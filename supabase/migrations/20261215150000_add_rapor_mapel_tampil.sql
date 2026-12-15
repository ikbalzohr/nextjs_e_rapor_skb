-- E-Rapor SKB Buol - pengaturan tampil baris mata pelajaran rapor per rombel.
-- Wali kelas (atau administrator) dapat menyembunyikan baris mata pelajaran
-- tertentu dari rapor/PDF dan ledger rombel binaannya pada satu periode,
-- misalnya baris pilihan yang tidak diselenggarakan untuk rombel itu.
-- kode_baris adalah kode baris rapor (termasuk baris gabungan C-IPAE /
-- C-IPSE), bukan hanya kode mata pelajaran. Bawaan: tidak ada baris
-- pengaturan berarti tampil, jadi data lama tidak berubah perilaku.
-- Menyembunyikan baris tidak menghapus nilai apa pun.
-- Model akses sama seperti tabel lain: server-only lewat secret key,
-- anon/authenticated dicabut, RLS aktif tanpa policy.

create table if not exists public.rapor_mapel_tampil (
  rapor_mapel_tampil_id text primary key,
  periode_id text not null references public.periode(periode_id) on delete cascade,
  rombel_id text not null references public.rombel(rombel_id) on delete cascade,
  kode_baris text not null,
  tampil boolean not null default true,
  diubah_pada text,
  unique (periode_id, rombel_id, kode_baris)
);

create index if not exists rapor_mapel_tampil_lookup_idx
  on public.rapor_mapel_tampil (periode_id, rombel_id);

revoke all on table public.rapor_mapel_tampil from anon, authenticated;
grant all on table public.rapor_mapel_tampil to service_role;
alter table public.rapor_mapel_tampil enable row level security;

-- Daftarkan tabel baru (dan nilai_asas yang belum terdaftar) ke daftar
-- tabel yang diizinkan RPC transaksi atomik, supaya salin struktur saat
-- menambah periode dapat ikut menyalin pengaturan tampil ini.
create or replace function public.erapor_apply_operations(operations jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  op jsonb;
  action_name text;
  table_name text;
  record_data jsonb;
  where_data jsonb;
  conflict_cols text;
  insert_cols text;
  select_cols text;
  update_cols text;
  statement text;
begin
  if jsonb_typeof(operations) <> 'array' then
    raise exception 'operations must be a JSON array';
  end if;

  for op in select value from jsonb_array_elements(operations)
  loop
    action_name := lower(coalesce(op->>'action', ''));
    table_name := lower(coalesce(op->>'table', ''));

    if table_name not in (
      'periode','pengaturan','ptk','ptk_periode','rombel','rombel_periode',
      'wali_kelas','peserta_didik','peserta_periode','mapel','mapel_periode',
      'penugasan','atp_modul','tujuan_pembelajaran','nilai','nilai_asas',
      'kehadiran_catatan','ekstrakurikuler','kunci_rapor','rapor_mapel_tampil'
    ) then
      raise exception 'table % is not allowed', table_name;
    end if;

    if action_name = 'upsert' then
      record_data := op->'record';
      if jsonb_typeof(record_data) <> 'object' or record_data = '{}'::jsonb then
        raise exception 'upsert record is required';
      end if;

      select string_agg(format('%I', key), ', ' order by key),
             string_agg(format('r.%I', key), ', ' order by key),
             string_agg(
               case when key not in (select value from jsonb_array_elements_text(op->'keys'))
                 then format('%I = excluded.%I', key, key)
               end,
               ', ' order by key
             )
        into insert_cols, select_cols, update_cols
      from jsonb_object_keys(record_data) as key;

      select string_agg(format('%I', value), ', ')
        into conflict_cols
      from jsonb_array_elements_text(op->'keys');

      if conflict_cols is null then
        raise exception 'upsert conflict keys are required';
      end if;

      if coalesce(update_cols, '') = '' then
        statement := format(
          'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) as r on conflict (%s) do nothing',
          table_name, insert_cols, select_cols, table_name, conflict_cols
        );
      else
        statement := format(
          'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) as r on conflict (%s) do update set %s',
          table_name, insert_cols, select_cols, table_name, conflict_cols, update_cols
        );
      end if;
      execute statement using record_data;

    elsif action_name = 'delete' then
      where_data := op->'where';
      if jsonb_typeof(where_data) <> 'object' or where_data = '{}'::jsonb then
        raise exception 'delete filter is required';
      end if;
      statement := format(
        'delete from public.%I as t where to_jsonb(t) @> $1',
        table_name
      );
      execute statement using where_data;

    else
      raise exception 'unsupported action %', action_name;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'operations', jsonb_array_length(operations));
end;
$$;

revoke all on function public.erapor_apply_operations(jsonb) from public, anon, authenticated;
grant execute on function public.erapor_apply_operations(jsonb) to service_role;

comment on function public.erapor_apply_operations(jsonb) is
  'Server-only atomic transaction endpoint for E-Rapor multi-write operations.';
