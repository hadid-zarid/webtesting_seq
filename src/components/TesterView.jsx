import React, { useState, useEffect } from 'react';
import { Send, Eye, Play, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { saveSubmission, fetchTasks } from '../lib/supabase';

export default function TesterView() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [nama, setNama] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  
  // Responses per task: { [taskId]: { seq: number, result: 'PASSED'|'FAILED', note: string } }
  const [taskResponses, setTaskResponses] = useState({});
  const [overallScore, setOverallScore] = useState('');
  const [overallNote, setOverallNote] = useState('');

  // Figma Embed active state: { [taskId]: 'design' | 'proto' | null }
  const [activeFigma, setActiveFigma] = useState({});

  // Status message
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    setLoading(true);
    const data = await fetchTasks();
    setTasks(data);
    setLoading(false);
  };

  const handleTaskResponseChange = (taskId, field, value) => {
    setTaskResponses(prev => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        [field]: value
      }
    }));
  };

  const toggleFigma = (taskId, mode) => {
    setActiveFigma(prev => {
      const current = prev[taskId];
      if (current === mode) {
        return { ...prev, [taskId]: null };
      }
      return { ...prev, [taskId]: mode };
    });
  };

  // Calculate Progress
  const calculateProgress = () => {
    const requiredBioCount = (nama.trim() ? 1 : 0) + (lokasi.trim() ? 1 : 0) + (tanggal ? 1 : 0);
    let taskFilledCount = 0;
    tasks.forEach(task => {
      const resp = taskResponses[task.id] || {};
      if (resp.seq) taskFilledCount++;
      if (resp.result) taskFilledCount++;
    });
    const overallFilled = overallScore ? 1 : 0;

    const totalRequired = 3 + (tasks.length * 2) + 1;
    const currentFilled = requiredBioCount + taskFilledCount + overallFilled;
    const percentage = Math.round((currentFilled / totalRequired) * 100);

    return { currentFilled, totalRequired, percentage };
  };

  const { currentFilled, totalRequired, percentage } = calculateProgress();

  const handleSaveToDatabase = async (e) => {
    if (e) e.preventDefault();
    if (!nama.trim()) {
      setStatusMsg({ type: 'error', text: 'Mohon isi Nama Responden terlebih dahulu!' });
      return;
    }

    setSubmitting(true);
    setStatusMsg({ type: '', text: '' });

    try {
      // Format task responses into structured list
      const formattedTaskResponses = tasks.map((task, idx) => {
        const resp = taskResponses[task.id] || {};
        return {
          task_order: idx + 1,
          task_title: task.title,
          seq_score: resp.seq ? Number(resp.seq) : null,
          result: resp.result || null,
          note: resp.note || ''
        };
      });

      const submissionPayload = {
        nama: nama.trim(),
        lokasi: lokasi.trim(),
        tanggal: tanggal,
        overallScore: overallScore ? Number(overallScore) : null,
        overallNote: overallNote.trim(),
        taskResponses: formattedTaskResponses
      };

      const result = await saveSubmission(submissionPayload);

      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });

      if (result.isLocal) {
        setStatusMsg({
          type: 'success',
          text: '✓ Data berhasil dikirim!'
        });
      } else {
        setStatusMsg({
          type: 'success',
          text: '✓ Data berhasil dikirim!'
        });
      }

      // Reset form fields after submission
      setNama('');
      setLokasi('');
      setTanggal(new Date().toISOString().split('T')[0]);
      setTaskResponses({});
      setOverallScore('');
      setOverallNote('');
      setActiveFigma({});
    } catch (err) {
      console.error(err);
      setStatusMsg({
        type: 'error',
        text: 'Gagal mengirim data ke Supabase: ' + (err.message || 'Terjadi kesalahan.')
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Helper Excel Export
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Respondent Bio
    const bioAoa = [
      ["DATA RESPONDEN"],
      ["Nama Responden", nama || "-"],
      ["Lokasi Posbankum", lokasi || "-"],
      ["Tanggal Pengujian", tanggal || "-"],
      ["Peran", "Paralegal / Tester"]
    ];
    const wsBio = XLSX.utils.aoa_to_sheet(bioAoa);
    wsBio['!cols'] = [{ wch: 22 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, wsBio, "Data Responden");

    // Sheet 2: SEQ Results
    const header = ["No", "Skenario Tugas", "Skor SEQ (1-7)", "Kategori", "Result", "Catatan / Observasi"];
    const catOf = (s) => !s ? "" : (s >= 6 ? "Sangat Mudah" : s >= 5 ? "Mudah" : s >= 4 ? "Cukup" : "Sulit");

    const taskRows = tasks.map((task, idx) => {
      const resp = taskResponses[task.id] || {};
      const seqVal = resp.seq ? Number(resp.seq) : "";
      return [
        idx + 1,
        task.title,
        seqVal,
        catOf(seqVal),
        resp.result || "",
        resp.note || ""
      ];
    });

    const validScores = tasks
      .map(task => (taskResponses[task.id] || {}).seq)
      .filter(val => val)
      .map(Number);

    const avg = validScores.length ? (validScores.reduce((a, b) => a + b, 0) / validScores.length) : "";

    const aoa = [
      ["HASIL PENGUJIAN SEQ (SINGLE EASE QUESTION) — RESPONDEN PARALEGAL"],
      [`Nama: ${nama}   |   Lokasi: ${lokasi}   |   Tanggal: ${tanggal}`],
      [],
      header,
      ...taskRows,
      [],
      ["", "RATA-RATA KESELURUHAN (per task)", avg === "" ? "" : Number(avg.toFixed(2)), avg === "" ? "" : catOf(avg), "", ""],
      ["", "Skor Penilaian Keseluruhan Sistem (1-7)", overallScore ? Number(overallScore) : "", catOf(overallScore ? Number(overallScore) : ""), "", ""],
      ["", "Masukan Keseluruhan", "", "", "", overallNote]
    ];
    const wsSeq = XLSX.utils.aoa_to_sheet(aoa);
    wsSeq['!cols'] = [{ wch: 5 }, { wch: 42 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, wsSeq, "Hasil SEQ");

    const fileName = `SEQ_${(nama || 'responden').replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(wb, fileName);

    setStatusMsg({ type: 'success', text: `File Excel "${fileName}" berhasil diunduh.` });
    setTimeout(() => setStatusMsg({ type: '', text: '' }), 4000);
  };

  const handleExportCsv = () => {
    const rows = [["Field", "Nilai"]];
    rows.push(["Nama Responden", nama]);
    rows.push(["Lokasi Posbankum", lokasi]);
    rows.push(["Tanggal Pengujian", tanggal]);

    tasks.forEach((task, idx) => {
      const resp = taskResponses[task.id] || {};
      rows.push([`[Task ${idx + 1}] ${task.title} - SEQ (1-7)`, resp.seq || ""]);
      rows.push([`[Task ${idx + 1}] ${task.title} - Result`, resp.result || ""]);
      rows.push([`[Task ${idx + 1}] ${task.title} - Catatan`, resp.note || ""]);
    });

    rows.push(["Skor Keseluruhan Sistem (1-7)", overallScore]);
    rows.push(["Masukan Keseluruhan", overallNote]);

    const csvContent = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fileName = `SEQ_${(nama || 'responden').replace(/\s+/g, '_')}.csv`;
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setStatusMsg({ type: 'success', text: `File CSV "${fileName}" berhasil diunduh.` });
    setTimeout(() => setStatusMsg({ type: '', text: '' }), 4000);
  };

  if (loading) {
    return (
      <div className="main-wrap" style={{ textAlign: 'center', paddingTop: '60px' }}>
        <p className="mono">Memuat skenario tugas pengujian...</p>
      </div>
    );
  }

  return (
    <>
      {/* Top Banner Header */}
      <header className="hero-header">
        <div className="wrap">
          <div className="hero-eyebrow">
            <Sparkles size={14} /> SI BAPAK — Sistem Aplikasi Posbankum Berdampak
          </div>
          <h1 className="hero-title">Formulir Usability Testing Paralegal</h1>
          <p className="hero-desc">
            Diisi oleh moderator/paralegal setelah mencoba tiap skenario tugas pada prototype. Skor menggunakan Single Ease Question (SEQ), skala 1–7.
          </p>
        </div>
      </header>

      {/* Sticky Progress Bar */}
      <div className="progress-rail">
        <div className="progress-rail-inner">
          <span className="progress-label">{currentFilled} / {totalRequired} terisi</span>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${percentage}%` }}></div>
          </div>
          <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--teal)' }}>
            {percentage}%
          </span>
        </div>
      </div>

      <div className="main-wrap">
        <form onSubmit={handleSaveToDatabase}>
          {/* Respondent Bio Card */}
          <section className="card card-respondent">
            <span className="task-tag">
              <span className="num">i</span> Data Responden
            </span>

            <label className="field-label" htmlFor="r-nama">
              Nama Responden <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              type="text"
              id="r-nama"
              placeholder="Masukkan nama lengkap responden"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
            />

            <label className="field-label" htmlFor="r-lokasi">
              Lokasi Posbankum
            </label>
            <input
              type="text"
              id="r-lokasi"
              placeholder="Contoh: Posbankum Jakarta / Bandung / Surabaya"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
            />

            <label className="field-label" htmlFor="r-tanggal">
              Tanggal Pengujian
            </label>
            <input
              type="date"
              id="r-tanggal"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
          </section>

          {/* Dynamic Task Cards */}
          {tasks.map((task, idx) => {
            const taskNum = idx + 1;
            const taskResp = taskResponses[task.id] || {};
            const activeFigmaMode = activeFigma[task.id];

            const fileKey = task.figmaFileKey || "SxF6aWo3DdXlIBYejVADHu";
            let embedUrl = "";
            if (activeFigmaMode === 'proto') {
              embedUrl = `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(
                `https://www.figma.com/proto/${fileKey}/desain-sibapak-fiks?node-id=${task.figmaNodeId}&starting-point-node-id=${task.figmaNodeId}&scaling=scale-down-width&content-scaling=fixed`
              )}`;
            } else if (activeFigmaMode === 'design') {
              embedUrl = `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(
                `https://www.figma.com/design/${fileKey}/desain-sibapak-fiks?node-id=${task.figmaNodeId}`
              )}`;
            }

            return (
              <section key={task.id} className="card">
                <span className="task-tag">
                  <span className="num">{taskNum}</span> Task {taskNum}
                </span>
                <h2 className="task-title">{task.title}</h2>
                <div className="instruction-box">{task.instruction}</div>

                {/* Figma Toggle Actions */}
                <div className="figma-actions">
                  <button
                    type="button"
                    className={`figma-btn ${activeFigmaMode === 'design' ? 'active' : ''}`}
                    onClick={() => toggleFigma(task.id, 'design')}
                  >
                    <Eye size={14} />
                    {activeFigmaMode === 'design' ? '▾ Sembunyikan Desain' : '▸ Lihat Desain (Statis)'}
                  </button>
                  <button
                    type="button"
                    className={`figma-btn ${activeFigmaMode === 'proto' ? 'active' : ''}`}
                    onClick={() => toggleFigma(task.id, 'proto')}
                  >
                    <Play size={14} />
                    {activeFigmaMode === 'proto' ? '▾ Sembunyikan Prototype' : '▸ Coba Prototype (Interaktif)'}
                  </button>
                </div>

                {/* Embedded Iframe */}
                {activeFigmaMode && (
                  <div className="figma-embed-container">
                    <iframe title={`Figma Embed Task ${taskNum}`} src={embedUrl} allowFullScreen />
                  </div>
                )}

                {/* SEQ Score Rating 1-7 */}
                <label className="field-label">Seberapa sulit atau mudah tugas ini diselesaikan? (SEQ)</label>
                <div className="seq-scale">
                  {[1, 2, 3, 4, 5, 6, 7].map(val => (
                    <label key={val} className="seq-option">
                      <input
                        type="radio"
                        name={`seq-task-${task.id}`}
                        value={val}
                        checked={Number(taskResp.seq) === val}
                        onChange={(e) => handleTaskResponseChange(task.id, 'seq', e.target.value)}
                      />
                      <span className="seq-btn">{val}</span>
                    </label>
                  ))}
                </div>
                <div className="seq-endlabels">
                  <span>1 · Sangat Sulit</span>
                  <span>7 · Sangat Mudah</span>
                </div>

                {/* Result Toggle PASSED / FAILED */}
                <label className="field-label">Apakah responden berhasil menyelesaikan tugas ini?</label>
                <div className="result-toggle">
                  <label className="result-option pass">
                    <input
                      type="radio"
                      name={`result-task-${task.id}`}
                      value="PASSED"
                      checked={taskResp.result === 'PASSED'}
                      onChange={(e) => handleTaskResponseChange(task.id, 'result', e.target.value)}
                    />
                    <span className="result-btn">
                      <CheckCircle2 size={16} /> PASSED
                    </span>
                  </label>

                  <label className="result-option fail">
                    <input
                      type="radio"
                      name={`result-task-${task.id}`}
                      value="FAILED"
                      checked={taskResp.result === 'FAILED'}
                      onChange={(e) => handleTaskResponseChange(task.id, 'result', e.target.value)}
                    />
                    <span className="result-btn">
                      <AlertCircle size={16} /> FAILED
                    </span>
                  </label>
                </div>

                {/* Optional Note */}
                <label className="field-label" htmlFor={`note-task-${task.id}`}>
                  Catatan / observasi / masukan untuk tugas ini <span className="optional-tag">(opsional)</span>
                </label>
                <textarea
                  id={`note-task-${task.id}`}
                  placeholder="Tuliskan kendala, kebingungan, atau komentar responden..."
                  value={taskResp.note || ''}
                  onChange={(e) => handleTaskResponseChange(task.id, 'note', e.target.value)}
                />
              </section>
            );
          })}

          {/* Final Card: Overall Score */}
          <section className="card" style={{ borderTop: '4px solid var(--ink)' }}>
            <span className="task-tag" style={{ color: 'var(--ink)' }}>
              <span className="num" style={{ background: 'var(--ink)' }}>✓</span> Penilaian Keseluruhan Sistem
            </span>
            <h2 className="task-title">Setelah mencoba semua tugas</h2>

            <label className="field-label">Secara keseluruhan, seberapa mudah sistem SI BAPAK ini digunakan?</label>
            <div className="seq-scale">
              {[1, 2, 3, 4, 5, 6, 7].map(val => (
                <label key={val} className="seq-option">
                  <input
                    type="radio"
                    name="overall-score"
                    value={val}
                    checked={Number(overallScore) === val}
                    onChange={(e) => setOverallScore(e.target.value)}
                  />
                  <span className="seq-btn">{val}</span>
                </label>
              ))}
            </div>
            <div className="seq-endlabels">
              <span>1 · Sangat Sulit</span>
              <span>7 · Sangat Mudah</span>
            </div>

            <label className="field-label" htmlFor="overall-note">
              Masukan/saran untuk perbaikan sistem secara keseluruhan <span className="optional-tag">(opsional)</span>
            </label>
            <textarea
              id="overall-note"
              placeholder="Tuliskan masukan umum atau saran pengembangan aplikasi ke depan..."
              value={overallNote}
              onChange={(e) => setOverallNote(e.target.value)}
            />
          </section>

          {/* Status Message */}
          {statusMsg.text && (
            <div className={`status-banner ${statusMsg.type}`}>
              {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="btn-group">
            <button
              type="submit"
              disabled={submitting}
              className="btn-action teal"
              style={{ padding: '14px 28px', fontSize: '15px' }}
            >
              <Send size={16} />
              {submitting ? 'Mengirim Data...' : 'Kirim Data'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
