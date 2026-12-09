-- E-Rapor SKB Buol - deskripsi capaian kokurikuler per peserta per periode.
-- Ditampilkan pada bagian B rapor (diisi lewat modal editor peserta didik).
-- Kolom ini belum tentu sudah diterapkan di proyek Supabase: sampai migrasi
-- ini dijalankan, penyimpanan deskripsi kokurikuler dilewati (kolom hanya
-- ditulis bila ada isinya) supaya penyimpanan data peserta didik tidak
-- gagal. Terapkan lewat Supabase SQL Editor, bersama migrasi nilai_asas
-- bila migrasi itu juga belum diterapkan.
-- Model akses sama seperti tabel peserta_periode: server-only lewat secret
-- key, anon/authenticated dicabut, RLS aktif tanpa policy.

alter table public.peserta_periode
  add column if not exists deskripsi_kokurikuler text;
