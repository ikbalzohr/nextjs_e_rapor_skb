-- E-Rapor SKB Buol - initial Supabase schema
-- Generated for staged migration from Google Drive/Apps Script.
-- Public client roles are intentionally blocked; server access uses Supabase secret key.

create table if not exists public.periode (
  periode_id text primary key,
  tahun_ajaran text not null,
  semester smallint not null check (semester in (1,2)),
  label text,
  aktif boolean not null default true,
  diubah_pada text
);

create table if not exists public.pengaturan (
  pengaturan_id text primary key,
  periode_id text not null unique references public.periode(periode_id) on delete cascade,
  nama_satuan text,
  npsn text,
  alamat text,
  kepala_satuan text,
  nip_kepala text,
  tempat_rapor text,
  tanggal_rapor text,
  fitur_aktif boolean not null default true,
  diubah_pada text
);

create table if not exists public.ptk (
  ptk_id text primary key,
  username_internal text not null unique,
  nama_lengkap text not null,
  nip text,
  tahun_lahir text,
  jabatan text,
  peran_default text,
  aktif_global boolean not null default true,
  email_internal text,
  kata_sandi text,
  password_hash text,
  wajib_ganti_sandi boolean not null default true,
  sandi_diubah_pada text,
  diubah_pada text
);

create table if not exists public.ptk_periode (
  ptk_periode_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  ptk_id text not null references public.ptk(ptk_id) on delete cascade,
  peran text not null,
  aktif boolean not null default true,
  paket_akses text,
  diubah_pada text,
  unique (periode_id, ptk_id)
);

create table if not exists public.rombel (
  rombel_id text primary key,
  kode_rombel text not null,
  program text not null,
  kelas_kelompok text not null,
  fase text not null,
  aktif_global boolean not null default true,
  diubah_pada text
);

create table if not exists public.rombel_periode (
  rombel_periode_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  rombel_id text not null references public.rombel(rombel_id) on delete cascade,
  aktif boolean not null default true,
  diubah_pada text,
  unique (periode_id, rombel_id)
);

create table if not exists public.wali_kelas (
  wali_kelas_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  rombel_id text not null references public.rombel(rombel_id) on delete cascade,
  ptk_id text not null references public.ptk(ptk_id) on delete restrict,
  aktif boolean not null default true,
  diubah_pada text,
  unique (periode_id, rombel_id)
);

create table if not exists public.peserta_didik (
  peserta_id text primary key,
  nisn text unique,
  nama_lengkap text not null,
  jenis_kelamin text,
  sumber_data text,
  aktif_global boolean not null default true,
  diubah_pada text
);

create table if not exists public.peserta_periode (
  peserta_periode_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text not null references public.peserta_didik(peserta_id) on delete cascade,
  rombel_id text references public.rombel(rombel_id) on delete set null,
  program text not null,
  kelas_kelompok text not null,
  fase text not null,
  status text,
  sakit integer not null default 0 check (sakit >= 0),
  izin integer not null default 0 check (izin >= 0),
  alpa integer not null default 0 check (alpa >= 0),
  catatan_wali text,
  mapel_pilihan text,
  diubah_pada text,
  unique (periode_id, peserta_id)
);

create table if not exists public.mapel (
  mapel_id text primary key,
  kode_mapel text not null unique,
  nama_mapel text not null,
  program text not null,
  fase text not null,
  kelompok_mapel text,
  aktif_global boolean not null default true,
  diubah_pada text
);

create table if not exists public.mapel_periode (
  mapel_periode_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  mapel_id text not null references public.mapel(mapel_id) on delete cascade,
  aktif boolean not null default true,
  diubah_pada text,
  unique (periode_id, mapel_id)
);

create table if not exists public.penugasan (
  penugasan_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  ptk_id text not null references public.ptk(ptk_id) on delete cascade,
  mapel_id text not null references public.mapel(mapel_id) on delete cascade,
  program text not null,
  kelas_kelompok text not null,
  aktif boolean not null default true,
  diubah_pada text
);

create index if not exists penugasan_scope_idx
  on public.penugasan (periode_id, ptk_id, mapel_id, program, kelas_kelompok);

create table if not exists public.atp_modul (
  modul_id text primary key,
  fase text not null,
  nama_mapel text not null,
  kode_mapel text not null,
  kelas text not null,
  semester text not null,
  urutan_modul integer not null default 0,
  judul_modul text,
  sumber_folder text,
  tautan_sumber text
);

create table if not exists public.tujuan_pembelajaran (
  tp_id text primary key,
  modul_id text not null references public.atp_modul(modul_id) on delete cascade,
  urutan_tp integer not null default 0,
  kode_tp text,
  deskripsi_tp text not null,
  jp numeric not null default 0
);

create index if not exists tujuan_pembelajaran_modul_idx
  on public.tujuan_pembelajaran (modul_id, urutan_tp);

create table if not exists public.nilai (
  nilai_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text not null references public.peserta_didik(peserta_id) on delete cascade,
  kode_mapel text not null,
  tp_id text not null,
  nilai numeric not null default 0 check (nilai >= 0 and nilai <= 100),
  keterangan text,
  diubah_pada text,
  unique (periode_id, peserta_id, kode_mapel, tp_id)
);

create index if not exists nilai_lookup_idx
  on public.nilai (periode_id, peserta_id, kode_mapel);

create table if not exists public.kehadiran_catatan (
  kehadiran_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text not null references public.peserta_didik(peserta_id) on delete cascade,
  sakit integer not null default 0 check (sakit >= 0),
  izin integer not null default 0 check (izin >= 0),
  alpa integer not null default 0 check (alpa >= 0),
  catatan_wali text,
  diubah_pada text,
  unique (periode_id, peserta_id)
);

create table if not exists public.ekstrakurikuler (
  ekstrakurikuler_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text not null references public.peserta_didik(peserta_id) on delete cascade,
  nama_kegiatan text not null,
  predikat text,
  deskripsi text,
  diubah_pada text
);

create index if not exists ekstrakurikuler_lookup_idx
  on public.ekstrakurikuler (periode_id, peserta_id);

create table if not exists public.kunci_rapor (
  kunci_rapor_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  peserta_id text references public.peserta_didik(peserta_id) on delete cascade,
  rombel_id text references public.rombel(rombel_id) on delete cascade,
  terkunci boolean not null default false,
  dikunci_oleh text,
  dikunci_pada text,
  catatan text,
  diubah_pada text
);

insert into public.periode (periode_id, tahun_ajaran, semester, label, aktif)
values
  ('PER-2526-1', '2025/2026', 1, '2025/2026 · Semester 1', true),
  ('PER-2526-2', '2025/2026', 2, '2025/2026 · Semester 2', true),
  ('PER-2627-1', '2026/2027', 1, '2026/2027 · Semester 1', true),
  ('PER-2627-2', '2026/2027', 2, '2026/2027 · Semester 2', true),
  ('PER-2728-1', '2027/2028', 1, '2027/2028 · Semester 1', true),
  ('PER-2728-2', '2027/2028', 2, '2027/2028 · Semester 2', true)
on conflict (periode_id) do nothing;

-- Server-only model: browser roles cannot directly access E-Rapor tables.
revoke all on table
  public.periode,
  public.pengaturan,
  public.ptk,
  public.ptk_periode,
  public.rombel,
  public.rombel_periode,
  public.wali_kelas,
  public.peserta_didik,
  public.peserta_periode,
  public.mapel,
  public.mapel_periode,
  public.penugasan,
  public.atp_modul,
  public.tujuan_pembelajaran,
  public.nilai,
  public.kehadiran_catatan,
  public.ekstrakurikuler,
  public.kunci_rapor
from anon, authenticated;

grant all on table
  public.periode,
  public.pengaturan,
  public.ptk,
  public.ptk_periode,
  public.rombel,
  public.rombel_periode,
  public.wali_kelas,
  public.peserta_didik,
  public.peserta_periode,
  public.mapel,
  public.mapel_periode,
  public.penugasan,
  public.atp_modul,
  public.tujuan_pembelajaran,
  public.nilai,
  public.kehadiran_catatan,
  public.ekstrakurikuler,
  public.kunci_rapor
to service_role;

alter table public.periode enable row level security;
alter table public.pengaturan enable row level security;
alter table public.ptk enable row level security;
alter table public.ptk_periode enable row level security;
alter table public.rombel enable row level security;
alter table public.rombel_periode enable row level security;
alter table public.wali_kelas enable row level security;
alter table public.peserta_didik enable row level security;
alter table public.peserta_periode enable row level security;
alter table public.mapel enable row level security;
alter table public.mapel_periode enable row level security;
alter table public.penugasan enable row level security;
alter table public.atp_modul enable row level security;
alter table public.tujuan_pembelajaran enable row level security;
alter table public.nilai enable row level security;
alter table public.kehadiran_catatan enable row level security;
alter table public.ekstrakurikuler enable row level security;
alter table public.kunci_rapor enable row level security;

comment on column public.ptk.kata_sandi is
  'Legacy compatibility only. Migrate existing plaintext credentials to password_hash, then clear this column.';
