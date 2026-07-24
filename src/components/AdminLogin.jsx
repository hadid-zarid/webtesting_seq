import React, { useState } from 'react';
import { ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function AdminLogin({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim()
        });

        if (error) throw error;

        if (data.user) {
          onLoginSuccess(data.user);
        }
      } catch (err) {
        console.error(err);
        setErrorMsg(err.message || 'Login Supabase Auth gagal. Periksa email & password Anda.');
      } finally {
        setLoading(false);
      }
    } else {
      setErrorMsg('Konfigurasi Supabase URL & Anon Key belum ditemukan di .env.local.');
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '440px', margin: '60px auto', padding: '0 20px' }}>
      <div className="card" style={{ padding: '32px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              background: 'var(--teal-soft)',
              color: 'var(--teal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 14px'
            }}
          >
            <ShieldCheck size={28} />
          </div>
          <h2 style={{ fontSize: '24px', color: 'var(--ink)' }}>Login Admin Dashboard</h2>
          <p style={{ fontSize: '13.5px', color: 'var(--charcoal-muted)', marginTop: '4px' }}>
            Masuk dengan akun Admin terdaftar di Supabase Auth.
          </p>
        </div>

        {errorMsg && (
          <div className="status-banner error" style={{ marginBottom: '18px' }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>
          <label className="field-label" htmlFor="admin-email">Email Admin</label>
          <input
            type="email"
            id="admin-email"
            placeholder="admin@posbankum.go.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label className="field-label" htmlFor="admin-password">Password</label>
          <input
            type="password"
            id="admin-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button
            type="submit"
            disabled={loading}
            className="btn-action teal"
            style={{ width: '100%', marginTop: '24px', justifyContent: 'center' }}
          >
            <KeyRound size={16} />
            {loading ? 'Memverifikasi Credentials...' : 'Masuk Ke Dashboard Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
