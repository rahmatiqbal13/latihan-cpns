-- Migrasi susulan: melengkapi tabel yang dibuat dari skema awal (sebelum sinkronisasi local-first).
-- Migrasi 20261127000000_init memakai `create table if not exists`, sehingga tabel lama tidak mendapat
-- kolom baru. Tanpa kolom ini trigger tolak_versi_lama gagal dan semua penyimpanan ke server ditolak (400).
-- Aman dijalankan berulang kali.

-- 1) Kolom updated_at. Baris lama diberi 'epoch' agar versi dari perangkat (yang belum terkirim) selalu menang;
--    baris baru memakai now() bila klien tidak mengirim nilai.
alter table public.attempts         add column if not exists updated_at timestamptz not null default 'epoch';
alter table public.attempt_answers  add column if not exists updated_at timestamptz not null default 'epoch';
alter table public.question_reports add column if not exists updated_at timestamptz not null default 'epoch';
alter table public.settings         add column if not exists updated_at timestamptz not null default 'epoch';
alter table public.attempts         alter column updated_at set default now();
alter table public.attempt_answers  alter column updated_at set default now();
alter table public.question_reports alter column updated_at set default now();
alter table public.settings         alter column updated_at set default now();

-- 2) Waktu reset terakhir (dipakai reset_progres dan penjaga reset).
alter table public.settings add column if not exists reset_at timestamptz;

-- 3) Jawaban hanya boleh menunjuk sesi milik pengguna yang sama (foreign key komposit).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'attempts_id_user_id_key'
                 and conrelid = 'public.attempts'::regclass) then
    alter table public.attempts add constraint attempts_id_user_id_key unique (id, user_id);
  end if;
  if exists (select 1 from pg_constraint where conname = 'attempt_answers_attempt_id_fkey'
             and conrelid = 'public.attempt_answers'::regclass) then
    alter table public.attempt_answers drop constraint attempt_answers_attempt_id_fkey;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'attempt_answers_attempt_id_user_id_fkey'
                 and conrelid = 'public.attempt_answers'::regclass) then
    alter table public.attempt_answers add constraint attempt_answers_attempt_id_user_id_fkey
      foreign key (attempt_id, user_id) references public.attempts (id, user_id) on delete cascade;
  end if;
end $$;

-- 4) Indeks yang ditambahkan bersama sinkronisasi.
create index if not exists attempts_user on public.attempts (user_id);
create index if not exists attempt_answers_user on public.attempt_answers (user_id);
create index if not exists attempt_answers_attempt_user on public.attempt_answers (attempt_id, user_id);
create index if not exists question_reports_user on public.question_reports (user_id);

-- 5) Minta PostgREST memuat ulang skema agar kolom baru langsung dikenali API.
notify pgrst, 'reload schema';
