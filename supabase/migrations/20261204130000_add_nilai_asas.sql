-- E-Rapor SKB Buol - nilai ASAS per peserta per mata pelajaran.
-- ASAS adalah komponen ke-7 nilai akhir mengikuti workbook Rapor
-- all-in-one SKB Buol (rata-rata TP1-TP6 + ASAS) dan menentukan paragraf
-- ASAS pada deskripsi capaian kompetensi.
-- Model akses sama seperti tabel nilai: server-only lewat secret key,
-- anon/authenticated dicabut, RLS aktif tanpa policy.

create table if not exists public.nilai_asas (
  nilai_asas_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text not null references public.peserta_didik(peserta_id) on delete cascade,
  kode_mapel text not null,
  nilai numeric not null default 0 check (nilai >= 0 and nilai <= 100),
  keterangan text,
  diubah_pada text,
  unique (periode_id, peserta_id, kode_mapel)
);

create index if not exists nilai_asas_lookup_idx
  on public.nilai_asas (periode_id, peserta_id, kode_mapel);

revoke all on table public.nilai_asas from anon, authenticated;
grant all on table public.nilai_asas to service_role;
alter table public.nilai_asas enable row level security;
