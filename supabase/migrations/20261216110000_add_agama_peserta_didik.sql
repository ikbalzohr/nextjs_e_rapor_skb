-- Agama peserta didik (permintaan tutor 2026-12-16): semua peserta
-- dianggap Islam sebagai bawaan, administrator menetapkan agama yang
-- sesuai untuk peserta non-Muslim di Data Master Peserta Didik. Baris
-- agama pada rapor mengikuti agama peserta (PABP untuk Islam, mapel
-- agama Kristen/Katolik/Hindu/Khonghucu untuk agama lainnya; mapel dan
-- ATP/TP kerangka awalnya ditambahkan sebagai data pada hari yang sama).
alter table public.peserta_didik
  add column if not exists agama text not null default 'Islam';

update public.peserta_didik
  set agama = 'Islam'
  where agama is null or btrim(agama) = '';
