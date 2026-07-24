import React, { useState } from 'react';
import { Database, Copy, Check, Terminal, ExternalLink } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function SupabaseSetupGuide({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const sqlScript = `-- 1. Buat Tabel test_submissions (Hasil Usability Testing)
create table if not exists public.test_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  respondent_name text not null,
  posbankum_location text,
  test_date date,
  overall_score integer,
  overall_note text,
  task_responses jsonb
);

-- 2. Buat Tabel usability_tasks (Skenario Tugas Usability Testing)
create table if not exists public.usability_tasks (
  id uuid primary key default gen_random_uuid(),
  task_order integer,
  title text not null,
  instruction text,
  figma_node_id text,
  figma_file_key text default 'SxF6aWo3DdXlIBYejVADHu',
  is_active boolean default true
);

-- 3. Buat Tabel profiles (Profil Pengguna / Admin / Paralegal)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  updated_at timestamptz default now(),
  full_name text,
  email text,
  role text default 'admin',
  posbankum_location text
);

-- 4. Aktifkan Row Level Security (RLS)
alter table public.test_submissions enable row level security;
alter table public.usability_tasks enable row level security;
alter table public.profiles enable row level security;

-- Hapus policy lama jika sudah ada agar aman di-run berulang kali
drop policy if exists "Izinkan public insert test_submissions" on public.test_submissions;
drop policy if exists "Izinkan public read test_submissions" on public.test_submissions;
drop policy if exists "Izinkan public delete test_submissions" on public.test_submissions;
drop policy if exists "Izinkan public read usability_tasks" on public.usability_tasks;
drop policy if exists "Izinkan public update usability_tasks" on public.usability_tasks;
drop policy if exists "Izinkan public read profiles" on public.profiles;
drop policy if exists "Izinkan user manage profiles" on public.profiles;

-- Buat ulang policy
create policy "Izinkan public insert test_submissions" on public.test_submissions
  for insert with check (true);

create policy "Izinkan public read test_submissions" on public.test_submissions
  for select using (true);

create policy "Izinkan public delete test_submissions" on public.test_submissions
  for delete using (true);

create policy "Izinkan public read usability_tasks" on public.usability_tasks
  for select using (true);

create policy "Izinkan public update usability_tasks" on public.usability_tasks
  for all using (true);

create policy "Izinkan public read profiles" on public.profiles
  for select using (true);

create policy "Izinkan user manage profiles" on public.profiles
  for all using (true);

-- 5. Auto-Trigger: Membuat Profile Otomatis Saat Sign Up Auth User Baru
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', 'admin');
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
`;

  const copySql = () => {
    navigator.clipboard.writeText(sqlScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '780px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Database size={22} color="var(--teal)" />
            <h2 style={{ fontSize: '20px' }}>Panduan Integrasi Database Supabase</h2>
          </div>
          <button type="button" className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
          <p style={{ marginBottom: '14px' }}>
            Skrip SQL di bawah ini sudah dilengkapi perintah <code>DROP POLICY IF EXISTS</code> sehingga aman di-run berulang kali di Supabase.
          </p>

          <ol style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <li>
              Buka dashboard Supabase Anda di <a href="https://supabase.com/dashboard/project/sannxfjvxekxamrfsjoy/sql/new" target="_blank" rel="noreferrer" style={{ color: 'var(--teal)', fontWeight: 600 }}>SQL Editor <ExternalLink size={12} /></a>.
            </li>
            <li>
              Paste skrip SQL di bawah ini, lalu klik <strong>RUN</strong>:
            </li>
          </ol>

          <div style={{ position: 'relative', marginTop: '10px' }}>
            <button
              type="button"
              onClick={copySql}
              className="figma-btn"
              style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                background: '#333',
                color: '#fff',
                borderColor: '#555',
                fontSize: '12px',
                padding: '4px 10px'
              }}
            >
              {copied ? <Check size={13} color="#4cd964" /> : <Copy size={13} />}
              {copied ? 'Tercopy!' : 'Copy SQL Script'}
            </button>
            <pre className="sql-box">{sqlScript}</pre>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button type="button" className="btn-action teal" onClick={onClose}>
            Tutup Modal
          </button>
        </div>
      </div>
    </div>
  );
}
