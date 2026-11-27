-- Skema data pemakaian (PRD §6.2, §6.5). Konten soal tetap di repo, bukan di sini.
-- Satu akun dibuat manual di Supabase Auth; pendaftaran dimatikan (config + dashboard). RLS aktif di semua tabel.
--
-- Sinkronisasi local-first: aplikasi menulis ke localStorage dulu, lalu mengirim baris yang berubah.
-- updated_at diisi klien; trigger menolak versi yang lebih lama (last-write-wins) dan baris
-- yang lebih tua dari reset terakhir (agar perangkat lain tidak menghidupkan lagi data yang sudah di-reset).

create table if not exists public.attempts (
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
  baru jsonb not null,           -- boolean[] (pertama_kali per soal)
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists attempts_user on public.attempts (user_id);

create table if not exists public.attempt_answers (
  id text primary key,           -- `${attempt_id}:${nomor}`
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  attempt_id uuid not null,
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
  dijawab_at timestamptz,
  updated_at timestamptz not null default now(),
  -- Jawaban hanya boleh menunjuk sesi milik pengguna yang sama.
  foreign key (attempt_id, user_id) references public.attempts (id, user_id) on delete cascade
);
create index if not exists attempt_answers_user on public.attempt_answers (user_id);
create index if not exists attempt_answers_attempt on public.attempt_answers (attempt_id, user_id);
create index if not exists attempt_answers_question on public.attempt_answers (question_id);

create table if not exists public.question_reports (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  question_id text, question_versi int,
  template_id text, template_versi int, seed bigint,
  alasan text not null check (alasan in ('kunci_salah','pembahasan_tidak_jelas','soal_ambigu','lainnya')),
  catatan text not null default '',
  status text not null default 'baru' check (status in ('baru','direvisi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists question_reports_user on public.question_reports (user_id);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  ambang_twk int not null default 65,
  ambang_tiu int not null default 80,
  ambang_tkp int not null default 166,
  ambang_hari_belajar_menit int not null default 20,
  updated_at timestamptz not null default now(),
  reset_at timestamptz           -- waktu "Reset progres" terakhir
);

-- ---------- Trigger: last-write-wins + penjaga reset ----------

create or replace function public.tolak_versi_lama()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  r timestamptz;
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null; -- versi di server lebih baru: abaikan
  end if;
  if tg_table_name <> 'settings' then
    select s.reset_at into r from public.settings s where s.user_id = new.user_id;
    if r is not null and new.updated_at < r then
      return null; -- baris dari sebelum reset: abaikan
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['attempts','attempt_answers','question_reports','settings'] loop
    execute format('drop trigger if exists tolak_versi_lama on public.%I', t);
    execute format(
      'create trigger tolak_versi_lama before insert or update on public.%I for each row execute function public.tolak_versi_lama()', t);
  end loop;
end $$;

-- ---------- Reset progres (semua perangkat) ----------

create or replace function public.reset_progres(p_reset_at timestamptz)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.attempts where user_id = (select auth.uid());        -- jawaban ikut terhapus (cascade)
  delete from public.question_reports where user_id = (select auth.uid());
  -- updated_at 'epoch' agar ambang batas dari klien tetap menang bila baris settings belum ada.
  insert into public.settings (user_id, reset_at, updated_at) values ((select auth.uid()), p_reset_at, 'epoch')
  on conflict (user_id) do update set reset_at = greatest(public.settings.reset_at, excluded.reset_at);
end $$;

-- ---------- Hak akses & RLS ----------

revoke all on public.attempts, public.attempt_answers, public.question_reports, public.settings from anon;
grant select, insert, update, delete on public.attempts, public.attempt_answers, public.question_reports, public.settings to authenticated;
revoke execute on function public.reset_progres(timestamptz) from public, anon;
grant execute on function public.reset_progres(timestamptz) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['attempts','attempt_answers','question_reports','settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists pemilik on public.%I', t);
    execute format(
      'create policy pemilik on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
