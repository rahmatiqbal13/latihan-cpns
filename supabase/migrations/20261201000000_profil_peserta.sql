-- Profil peserta untuk Beranda v2: sapaan, target formasi, hitung mundur ujian, target hari belajar.
-- Aman dijalankan berulang kali. Sebelum migrasi ini dijalankan, aplikasi tetap menyimpan profil di perangkat.
alter table public.settings add column if not exists nama_peserta text not null default '';
alter table public.settings add column if not exists target_formasi text not null default '';
alter table public.settings add column if not exists tanggal_ujian date;
alter table public.settings add column if not exists target_hari_minggu int not null default 4
  check (target_hari_minggu between 1 and 7);
