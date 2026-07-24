import React, { useState, useEffect } from 'react';
import {
  Users, BarChart3, ListFilter, Search, Trash2, Eye, Download, FileSpreadsheet, Plus, Save,
  CheckCircle2, AlertCircle, RefreshCw, Layers, Sparkles
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { fetchSubmissions, deleteSubmission, fetchTasks, saveTasks } from '../lib/supabase';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'submissions' | 'tasks'
  const [submissions, setSubmissions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');

  // Selected Submission Modal
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  // Editing Tasks State
  const [editableTasks, setEditableTasks] = useState([]);
  const [taskSaveMsg, setTaskSaveMsg] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [subsData, tasksData] = await Promise.all([
        fetchSubmissions(),
        fetchTasks()
      ]);
      setSubmissions(subsData || []);
      setTasks(tasksData || []);
      setEditableTasks(tasksData || []);
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus data responden ini?')) return;
    try {
      await deleteSubmission(id);
      setSubmissions(prev => prev.filter(item => item.id !== id));
      if (selectedSubmission?.id === id) setSelectedSubmission(null);
    } catch (err) {
      alert('Gagal menghapus data: ' + err.message);
    }
  };

  // Calculations for Overview Analytics
  const totalRespondents = submissions.length;
  
  const overallScores = submissions.map(s => s.overall_score).filter(Boolean);
  const avgOverallScore = overallScores.length
    ? (overallScores.reduce((a, b) => a + b, 0) / overallScores.length).toFixed(2)
    : '0.0';

  // Per Task Analytics
  const taskStats = tasks.map((task, idx) => {
    const taskOrder = idx + 1;
    let totalSeq = 0;
    let seqCount = 0;
    let passCount = 0;
    let totalResults = 0;

    submissions.forEach(sub => {
      const responses = sub.task_responses || [];
      const resp = responses.find(r => r.task_order === taskOrder || r.task_title === task.title);
      if (resp) {
        if (resp.seq_score) {
          totalSeq += Number(resp.seq_score);
          seqCount++;
        }
        if (resp.result === 'PASSED') passCount++;
        if (resp.result) totalResults++;
      }
    });

    const avgSeq = seqCount ? (totalSeq / seqCount).toFixed(2) : '-';
    const passRate = totalResults ? Math.round((passCount / totalResults) * 100) : 0;

    return {
      taskOrder,
      title: task.title,
      avgSeq,
      passCount,
      totalResults,
      passRate
    };
  });

  // Calculate Overall Global Pass Rate
  let globalPass = 0;
  let globalTotal = 0;
  submissions.forEach(sub => {
    (sub.task_responses || []).forEach(r => {
      if (r.result === 'PASSED') globalPass++;
      if (r.result) globalTotal++;
    });
  });
  const globalPassRate = globalTotal ? Math.round((globalPass / globalTotal) * 100) : 0;

  // Filter Submissions
  const filteredSubmissions = submissions.filter(sub => {
    const nameMatch = (sub.respondent_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const locMatch = !selectedLocation || (sub.posbankum_location || '') === selectedLocation;
    return nameMatch && locMatch;
  });

  const locationsList = Array.from(
    new Set(submissions.map(s => s.posbankum_location).filter(Boolean))
  );

  // Mass Export All Submissions to Excel
  const exportAllToExcel = () => {
    if (!submissions.length) {
      alert('Belum ada data responden untuk diexport.');
      return;
    }

    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summaryHeader = [
      "ID", "Tanggal Pengujian", "Nama Responden", "Lokasi Posbankum", "Skor Overall (1-7)", "Masukan Keseluruhan"
    ];
    const summaryRows = submissions.map(s => [
      s.id,
      s.test_date || s.created_at?.split('T')[0] || "",
      s.respondent_name || "-",
      s.posbankum_location || "-",
      s.overall_score || "",
      s.overall_note || ""
    ]);
    const wsSummary = XLSX.utils.aoa_to_sheet([["RINGKASAN RESPONDEN USABILITY TESTING"], [], summaryHeader, ...summaryRows]);
    wsSummary['!cols'] = [{ wch: 15 }, { wch: 15 }, { wch: 25 }, { wch: 20 }, { wch: 18 }, { wch: 45 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan Responden");

    // Task Details Sheet
    const taskDetailsHeader = [
      "Nama Responden", "Lokasi", "Task #", "Skenario Tugas", "Skor SEQ (1-7)", "Result", "Catatan Observasi"
    ];
    const taskDetailsRows = [];
    submissions.forEach(sub => {
      (sub.task_responses || []).forEach(tr => {
        taskDetailsRows.push([
          sub.respondent_name,
          sub.posbankum_location,
          tr.task_order,
          tr.task_title,
          tr.seq_score || "",
          tr.result || "",
          tr.note || ""
        ]);
      });
    });

    const wsDetails = XLSX.utils.aoa_to_sheet([["DETAIL JAWABAN PER TASK"], [], taskDetailsHeader, ...taskDetailsRows]);
    wsDetails['!cols'] = [{ wch: 22 }, { wch: 18 }, { wch: 8 }, { wch: 35 }, { wch: 14 }, { wch: 10 }, { wch: 45 }];
    XLSX.utils.book_append_sheet(wb, wsDetails, "Detail Task");

    XLSX.writeFile(wb, `Laporan_Usability_Testing_SI_BAPAK_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleDeleteTask = (index) => {
    if (editableTasks.length <= 1) {
      alert('Minimal harus ada 1 skenario tugas.');
      return;
    }
    if (!window.confirm('Hapus skenario tugas ini?')) return;
    const updated = editableTasks.filter((_, i) => i !== index);
    setEditableTasks(updated);
  };

  // Task Management Handlers
  const handleTaskChange = (index, field, value) => {
    const updated = [...editableTasks];
    updated[index][field] = value;
    setEditableTasks(updated);
  };

  const handleAddNewTask = () => {
    const newTask = {
      id: Date.now(),
      title: 'Tugas Baru',
      instruction: 'Instruksi tugas...',
      figmaNodeId: '2-1375',
      figmaFileKey: 'SxF6aWo3DdXlIBYejVADHu',
      is_active: true
    };
    setEditableTasks([...editableTasks, newTask]);
  };

  const handleSaveAllTasks = async () => {
    try {
      await saveTasks(editableTasks);
      setTasks(editableTasks);
      setTaskSaveMsg('✓ Daftar skenario tugas berhasil diperbarui.');
      setTimeout(() => setTaskSaveMsg(''), 3500);
    } catch (err) {
      alert('Gagal menyimpan tugas: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="main-wrap-wide" style={{ textAlign: 'center', paddingTop: '60px' }}>
        <p className="mono">Memuat data Admin Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="main-wrap-wide" style={{ marginTop: '24px' }}>
      {/* Top Header Admin */}
      <div className="admin-header">
        <div>
          <h1 style={{ fontSize: '26px' }}>Dashboard Admin Usability Testing</h1>
          <p style={{ color: 'var(--charcoal-muted)', fontSize: '14px' }}>
            SI BAPAK — Monitoring hasil pengujian, statistik SEQ, & manajemen skenario tugas.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="button" className="btn-action secondary" onClick={loadData}>
            <RefreshCw size={15} /> Refresh Data
          </button>
          <button type="button" className="btn-action teal" onClick={exportAllToExcel}>
            <FileSpreadsheet size={15} /> Export Laporan Excel
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="tabs-nav">
        <button
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <BarChart3 size={16} /> Analitik & Overview
        </button>
        <button
          className={`tab-btn ${activeTab === 'submissions' ? 'active' : ''}`}
          onClick={() => setActiveTab('submissions')}
        >
          <Users size={16} /> Data Responden ({submissions.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          <Layers size={16} /> Manajemen Skenario Task ({tasks.length})
        </button>
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <>
          {/* Key Metric Stats Grid */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Responden Tested</span>
              <span className="stat-value">{totalRespondents}</span>
              <span className="stat-sub">Responden Selesai</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Rata-Rata SEQ Keseluruhan</span>
              <span className="stat-value">{avgOverallScore} <span style={{ fontSize: '18px', color: '#888' }}>/ 7</span></span>
              <span className="stat-sub">
                {Number(avgOverallScore) >= 5.5 ? '✓ Sangat Baik' : Number(avgOverallScore) >= 4 ? 'Cukup Mudah' : 'Perlu Evaluasi'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Global Pass Rate %</span>
              <span className="stat-value">{globalPassRate}%</span>
              <span className="stat-sub">{globalPass} passed dari {globalTotal} percobaan</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Skenario Tugas Aktif</span>
              <span className="stat-value">{tasks.length}</span>
              <span className="stat-sub">Tugas Usability</span>
            </div>
          </div>

          {/* Per-Task Analytics Table */}
          <div className="card">
            <h2 style={{ fontSize: '19px', marginBottom: '16px' }}>Ringkasan Performa Per Skenario Tugas (Task)</h2>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task #</th>
                    <th>Judul Skenario Tugas</th>
                    <th>Rata-Rata SEQ (1-7)</th>
                    <th>Kategori SEQ</th>
                    <th>Pass / Total</th>
                    <th>Pass Rate %</th>
                  </tr>
                </thead>
                <tbody>
                  {taskStats.map((st) => (
                    <tr key={st.taskOrder}>
                      <td className="mono" style={{ fontWeight: 600 }}>Task {st.taskOrder}</td>
                      <td style={{ fontWeight: 500 }}>{st.title}</td>
                      <td className="mono" style={{ fontSize: '15px', fontWeight: 600, color: 'var(--teal)' }}>
                        {st.avgSeq}
                      </td>
                      <td>
                        <span className={`badge ${
                          st.avgSeq >= 6 ? 'badge-success' : st.avgSeq >= 5 ? 'badge-info' : 'badge-warning'
                        }`}>
                          {st.avgSeq === '-' ? '-' : (st.avgSeq >= 6 ? 'Sangat Mudah' : st.avgSeq >= 5 ? 'Mudah' : 'Perlu Perbaikan')}
                        </span>
                      </td>
                      <td className="mono">{st.passCount} / {st.totalResults}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ flex: 1, background: '#eee', height: '6px', borderRadius: '99px', overflow: 'hidden', minWidth: '60px' }}>
                            <div
                              style={{
                                width: `${st.passRate}%`,
                                height: '100%',
                                background: st.passRate >= 80 ? 'var(--teal)' : st.passRate >= 50 ? 'var(--ochre)' : 'var(--danger)'
                              }}
                            />
                          </div>
                          <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>{st.passRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: DATA RESPONDEN SUBMISSIONS */}
      {activeTab === 'submissions' && (
        <div className="card">
          {/* Controls Bar */}
          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#999' }} />
              <input
                type="text"
                placeholder="Cari nama responden..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ paddingLeft: '36px' }}
              />
            </div>

            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              style={{ width: '220px' }}
            >
              <option value="">Semua Lokasi Posbankum</option>
              {locationsList.map(loc => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          {/* Submissions Table */}
          {filteredSubmissions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--charcoal-muted)' }}>
              Belum ada data responden yang sesuai.
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Nama Responden</th>
                    <th>Lokasi Posbankum</th>
                    <th>Skor Overall</th>
                    <th>Progres Task</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubmissions.map((sub) => {
                    const taskResp = sub.task_responses || [];
                    const passedCount = taskResp.filter(r => r.result === 'PASSED').length;
                    const dateStr = sub.test_date || (sub.created_at ? sub.created_at.split('T')[0] : '-');

                    return (
                      <tr key={sub.id}>
                        <td className="mono" style={{ fontSize: '13px' }}>{dateStr}</td>
                        <td style={{ fontWeight: 600, color: 'var(--ink)' }}>{sub.respondent_name}</td>
                        <td>{sub.posbankum_location || '-'}</td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {sub.overall_score ? `${sub.overall_score} / 7` : '-'}
                        </td>
                        <td>
                          <span className="badge badge-info">
                            {passedCount} / {tasks.length} Passed
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="figma-btn"
                              style={{ padding: '4px 8px', fontSize: '12px' }}
                              onClick={() => setSelectedSubmission(sub)}
                              title="Lihat Detail Responden"
                            >
                              <Eye size={13} /> Detail
                            </button>
                            <button
                              type="button"
                              className="btn-action danger"
                              style={{ padding: '4px 8px', fontSize: '12px' }}
                              onClick={() => handleDelete(sub.id)}
                              title="Hapus Data"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MANAJEMEN SKENARIO TASK */}
      {activeTab === 'tasks' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div>
              <h2 style={{ fontSize: '20px' }}>Kelola Skenario Tugas Testing</h2>
              <p style={{ fontSize: '13.5px', color: 'var(--charcoal-muted)' }}>
                Ubah judul, instruksi, atau node Figma dari skenario tugas yang ditampilkan ke Tester.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" className="btn-action secondary" onClick={handleAddNewTask}>
                <Plus size={15} /> Tambah Task Baru
              </button>
              <button type="button" className="btn-action teal" onClick={handleSaveAllTasks}>
                <Save size={15} /> Simpan Perubahan Task
              </button>
            </div>
          </div>

          {taskSaveMsg && (
            <div className="status-banner success" style={{ marginBottom: '16px' }}>
              <CheckCircle2 size={16} />
              <span>{taskSaveMsg}</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {editableTasks.map((t, idx) => (
              <div key={t.id || idx} style={{ border: '1px solid var(--line)', padding: '18px', borderRadius: 'var(--radius-sm)', background: 'var(--paper)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                  <span className="task-tag"><span className="num">{idx + 1}</span> Task {idx + 1}</span>
                  <button
                    type="button"
                    className="btn-action danger"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => handleDeleteTask(idx)}
                  >
                    <Trash2 size={13} /> Hapus Task
                  </button>
                </div>

                <label className="field-label" style={{ marginTop: '4px' }}>Judul Task</label>
                <input
                  type="text"
                  value={t.title}
                  onChange={(e) => handleTaskChange(idx, 'title', e.target.value)}
                />

                <label className="field-label">Instruksi Tugas Responden</label>
                <textarea
                  value={t.instruction}
                  onChange={(e) => handleTaskChange(idx, 'instruction', e.target.value)}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                  <div>
                    <label className="field-label" style={{ marginTop: '0' }}>Figma Node ID</label>
                    <input
                      type="text"
                      value={t.figmaNodeId || ''}
                      placeholder="Contoh: 2-1375"
                      onChange={(e) => handleTaskChange(idx, 'figmaNodeId', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" style={{ marginTop: '0' }}>Figma File Key</label>
                    <input
                      type="text"
                      value={t.figmaFileKey || 'SxF6aWo3DdXlIBYejVADHu'}
                      onChange={(e) => handleTaskChange(idx, 'figmaFileKey', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DETAIL SUBMISSION MODAL */}
      {selectedSubmission && (
        <div className="modal-overlay" onClick={() => setSelectedSubmission(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '20px' }}>Detail Responden: {selectedSubmission.respondent_name}</h2>
                <p style={{ fontSize: '13px', color: 'var(--charcoal-muted)' }}>
                  Lokasi: {selectedSubmission.posbankum_location || '-'} | Tanggal: {selectedSubmission.test_date || '-'}
                </p>
              </div>
              <button type="button" className="close-btn" onClick={() => setSelectedSubmission(null)}>
                ✕
              </button>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '14px', marginBottom: '16px' }}>
                <span className="badge badge-info" style={{ fontSize: '14px', padding: '6px 12px' }}>
                  Skor Keseluruhan: {selectedSubmission.overall_score ? `${selectedSubmission.overall_score} / 7` : '-'}
                </span>
              </div>

              {selectedSubmission.overall_note && (
                <div className="instruction-box" style={{ marginBottom: '20px' }}>
                  <strong>Masukan Keseluruhan:</strong>
                  <p style={{ marginTop: '4px' }}>{selectedSubmission.overall_note}</p>
                </div>
              )}

              <h3 style={{ fontSize: '16px', marginBottom: '12px' }}>Hasil Pengerjaan Per Skenario Task:</h3>

              {(selectedSubmission.task_responses || []).map((tr, index) => (
                <div
                  key={index}
                  style={{
                    border: '1px solid var(--line)',
                    padding: '14px',
                    borderRadius: 'var(--radius-sm)',
                    marginBottom: '10px',
                    background: 'var(--paper)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--ink)' }}>[Task {tr.task_order}] {tr.task_title}</strong>
                    <span className={`badge ${tr.result === 'PASSED' ? 'badge-success' : 'badge-danger'}`}>
                      {tr.result || 'N/A'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '16px', marginTop: '8px', fontSize: '13.5px' }}>
                    <span>Skor SEQ: <strong>{tr.seq_score || '-'} / 7</strong></span>
                  </div>

                  {tr.note && (
                    <div style={{ marginTop: '8px', fontSize: '13px', color: '#555', fontStyle: 'italic' }}>
                      Catatan: "{tr.note}"
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn-action secondary"
                onClick={() => setSelectedSubmission(null)}
              >
                Tutup Modal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
