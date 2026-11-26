-- Skema data pemakaian (PRD §6.2, §6.5). Konten soal tetap di repo, bukan di sini.
-- Satu akun dibuat manual di Supabase Auth; pendaftaran dimatikan. RLS aktif di semua tabel.

create table if not exists attempts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  package_id text,
  model_id_drill text,
  mode text not null check (mode in ('belajar','simulasi','kelemahan','drill')),
  judul text not null,
  mulai_at timestamptz not null,
  selesai_at timestamptz,
  batas_waktu_at timestamptz,
  skor_twk int, skor_tiu int, skor_tkp int,
  status text not null check (status in ('berjalan','selesai')),
  items jsonb not null,          -- ItemRef[]: soal bank / template + seed
  urutan_opsi jsonb not null,    -- string[][]
  baru jsonb not null            -- boolean[] (pertama_kali per soal)
);

create table if not exists attempt_answers (
  id text primary key,           -- `${attempt_id}:${nomor}`
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  attempt_id uuid not null references attempts on delete cascade,
  nomor int not null,
  sumber_soal text not null check (sumber_soal in ('bank','generator')),
  question_id text, question_versi int,
  template_id text, template_versi int, seed bigint,
  model_id text not null,
  subtes text not null check (subtes in ('TWK','TIU','TKP')),
  topik text not null,
  opsi_dipilih_id text,
  skor int not null,
  benar boolean not null,
  urutan_opsi_ditampilkan jsonb not null,
  keyakinan text check (keyakinan in ('yakin','ragu','menebak')),
  ditandai_ragu boolean not null default false,
  waktu_detik real not null default 0,
  waktu_target_detik int not null,
  jumlah_kunjungan int not null default 0,
  pertama_dibuka_at timestamptz,
  terakhir_diubah_at timestamptz,
  penyebab_salah text,
  penyebab_disarankan text,
  pertama_kali boolean not null,
  dijawab_at timestamptz
);
create index if not exists attempt_answers_attempt on attempt_answers (attempt_id);
create index if not exists attempt_answers_question on attempt_answers (question_id);

create table if not exists question_reports (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  question_id text, question_versi int,
  template_id text, template_versi int, seed bigint,
  alasan text not null check (alasan in ('kunci_salah','pembahasan_tidak_jelas','soal_ambigu','lainnya')),
  catatan text not null default '',
  status text not null default 'baru' check (status in ('baru','direvisi')),
  created_at timestamptz not null default now()
);

create table if not exists settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  ambang_twk int not null default 65,
  ambang_tiu int not null default 80,
  ambang_tkp int not null default 166,
  ambang_hari_belajar_menit int not null default 20
);

do $$
declare t text;
begin
  foreach t in array array['attempts','attempt_answers','question_reports','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists pemilik on %I', t);
    execute format('create policy pemilik on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
