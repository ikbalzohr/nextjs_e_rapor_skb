import { getSiteEnvironment } from "./runtime";
import {
  periodId,
  type DriveBootstrapData,
  type DriveOperation,
  type DriveTable,
  type SheetRow,
} from "./drive-api";

const tableNames: Record<DriveTable, string> = {
  PERIODE: "periode",
  PENGATURAN: "pengaturan",
  PTK: "ptk",
  PTK_PERIODE: "ptk_periode",
  ROMBEL: "rombel",
  ROMBEL_PERIODE: "rombel_periode",
  WALI_KELAS: "wali_kelas",
  PESERTA_DIDIK: "peserta_didik",
  PESERTA_PERIODE: "peserta_periode",
  MAPEL: "mapel",
  MAPEL_PERIODE: "mapel_periode",
  PENUGASAN: "penugasan",
  ATP_MODUL: "atp_modul",
  TUJUAN_PEMBELAJARAN: "tujuan_pembelajaran",
  NILAI: "nilai",
  NILAI_ASAS: "nilai_asas",
  KEHADIRAN_CATATAN: "kehadiran_catatan",
  EKSTRAKURIKULER: "ekstrakurikuler",
  KUNCI_RAPOR: "kunci_rapor",
  RAPOR_MAPEL_TAMPIL: "rapor_mapel_tampil",
};

const primaryKeys: Record<DriveTable, string[]> = {
  PERIODE: ["periode_id"],
  PENGATURAN: ["pengaturan_id"],
  PTK: ["ptk_id"],
  PTK_PERIODE: ["ptk_periode_id"],
  ROMBEL: ["rombel_id"],
  ROMBEL_PERIODE: ["rombel_periode_id"],
  WALI_KELAS: ["wali_kelas_id"],
  PESERTA_DIDIK: ["peserta_id"],
  PESERTA_PERIODE: ["peserta_periode_id"],
  MAPEL: ["mapel_id"],
  MAPEL_PERIODE: ["mapel_periode_id"],
  PENUGASAN: ["penugasan_id"],
  ATP_MODUL: ["modul_id"],
  TUJUAN_PEMBELAJARAN: ["tp_id"],
  NILAI: ["nilai_id"],
  NILAI_ASAS: ["nilai_asas_id"],
  KEHADIRAN_CATATAN: ["kehadiran_id"],
  EKSTRAKURIKULER: ["ekstrakurikuler_id"],
  KUNCI_RAPOR: ["kunci_rapor_id"],
  RAPOR_MAPEL_TAMPIL: ["rapor_mapel_tampil_id"],
};

function credentials() {
  const environment = getSiteEnvironment();
  const url = (environment.SUPABASE_URL || environment.NEXT_PUBLIC_SUPABASE_URL)?.trim().replace(/\/$/, "");
  const key = (environment.SUPABASE_SECRET_KEY || environment.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) {
    throw new Error("Koneksi database belum dikonfigurasi.");
  }
  if (key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY tidak boleh menggunakan publishable key.");
  }
  return { url, key };
}

function filterQuery(filters: SheetRow) {
  return Object.entries(filters)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=eq.${encodeURIComponent(String(value))}`)
    .join("&");
}

async function rest<T>(
  table: DriveTable,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    filters?: SheetRow;
    body?: unknown;
    prefer?: string;
    conflictKeys?: string[];
    range?: { from: number; to: number };
    orderBy?: string;
  } = {},
): Promise<T> {
  const { url, key } = credentials();
  const tableName = tableNames[table];
  const queryParts: string[] = [];
  const filters = filterQuery(options.filters ?? {});
  if (filters) queryParts.push(filters);
  if (options.conflictKeys?.length) queryParts.push(`on_conflict=${encodeURIComponent(options.conflictKeys.join(","))}`);
  if (options.orderBy) queryParts.push(`order=${encodeURIComponent(options.orderBy)}.asc`);
  const endpoint = `${url}/rest/v1/${tableName}${queryParts.length ? `?${queryParts.join("&")}` : ""}`;
  const response = await fetch(endpoint, {
    method: options.method ?? "GET",
    headers: {
      apikey: key,
      "content-type": "application/json",
      ...(options.prefer ? { Prefer: options.prefer } : {}),
      ...(options.range ? { Range: `${options.range.from}-${options.range.to}`, "Range-Unit": "items" } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Database ${tableName} merespons HTTP ${response.status}: ${detail.slice(0, 500)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function supabaseList(table: DriveTable, filters: SheetRow = {}) {
  const pageSize = 1000;
  const rows: SheetRow[] = [];
  const orderBy = primaryKeys[table][0];

  for (let from = 0; ; from += pageSize) {
    const page = await rest<SheetRow[]>(table, {
      filters,
      range: { from, to: from + pageSize - 1 },
      orderBy,
    });
    rows.push(...page);
    if (page.length < pageSize) break;
  }

  return rows;
}

export async function supabaseUpsert(table: DriveTable, record: SheetRow, keys: string[], context: SheetRow = {}) {
  void context;
  const rows = await rest<SheetRow[]>(table, {
    method: "POST",
    body: record,
    conflictKeys: keys,
    prefer: "resolution=merge-duplicates,return=representation",
  });
  return { ok: true, rows };
}

export async function supabaseDelete(table: DriveTable, where: SheetRow, context: SheetRow = {}) {
  void context;
  if (!Object.keys(where).length) throw new Error("Database delete membutuhkan filter.");
  await rest<unknown>(table, {
    method: "DELETE",
    filters: where,
    prefer: "return=minimal",
  });
  return { ok: true };
}

async function tryAtomicRpc(operations: DriveOperation[]) {
  const { url, key } = credentials();
  const response = await fetch(`${url}/rest/v1/rpc/erapor_apply_operations`, {
    method: "POST",
    headers: {
      apikey: key,
      "content-type": "application/json",
    },
    body: JSON.stringify({ operations }),
    cache: "no-store",
  });
  if (response.ok) return true;
  const detail = await response.text();
  if (
    response.status === 404
    || detail.includes("PGRST202")
    || detail.toLowerCase().includes("could not find the function")
  ) return false;
  throw new Error(`Database atomic transaction HTTP ${response.status}: ${detail.slice(0, 500)}`);
}

type UndoStep =
  | { kind: "delete"; table: DriveTable; where: SheetRow }
  | { kind: "restore"; table: DriveTable; rows: SheetRow[]; keys: string[] };

function filtersFromRecord(record: SheetRow, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, record[key]]));
}

async function rollbackSteps(steps: UndoStep[], context: SheetRow) {
  const errors: string[] = [];
  for (const step of [...steps].reverse()) {
    try {
      if (step.kind === "delete") {
        await supabaseDelete(step.table, step.where, context);
      } else {
        for (const row of step.rows) {
          await supabaseUpsert(step.table, row, step.keys, context);
        }
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return errors;
}

async function compensatingTransaction(operations: DriveOperation[], context: SheetRow) {
  const undo: UndoStep[] = [];
  try {
    for (const operation of operations) {
      if (operation.action === "upsert") {
        const where = filtersFromRecord(operation.record, operation.keys);
        const before = await supabaseList(operation.table, where);
        await supabaseUpsert(operation.table, operation.record, operation.keys, context);
        if (before.length) {
          undo.push({ kind: "restore", table: operation.table, rows: before, keys: primaryKeys[operation.table] });
        } else {
          undo.push({ kind: "delete", table: operation.table, where });
        }
      } else {
        const before = await supabaseList(operation.table, operation.where);
        await supabaseDelete(operation.table, operation.where, context);
        if (before.length) {
          undo.push({ kind: "restore", table: operation.table, rows: before, keys: primaryKeys[operation.table] });
        }
      }
    }
    return { ok: true, mode: "compensating" as const };
  } catch (error) {
    const rollbackErrors = await rollbackSteps(undo, context);
    const baseMessage = error instanceof Error ? error.message : String(error);
    const rollbackMessage = rollbackErrors.length ? ` Rollback errors: ${rollbackErrors.join(" | ")}` : "";
    throw new Error(`${baseMessage}.${rollbackMessage}`);
  }
}

export async function supabaseTransaction(operations: DriveOperation[], context: SheetRow = {}) {
  if (!operations.length) return { ok: true, mode: "noop" as const };
  if (await tryAtomicRpc(operations)) return { ok: true, mode: "atomic-rpc" as const };
  return compensatingTransaction(operations, context);
}

const periodScopedTables = new Set<DriveTable>([
  "PENGATURAN",
  "PTK_PERIODE",
  "ROMBEL_PERIODE",
  "WALI_KELAS",
  "PESERTA_PERIODE",
  "MAPEL_PERIODE",
  "PENUGASAN",
  "NILAI",
  "NILAI_ASAS",
  "KEHADIRAN_CATATAN",
  "EKSTRAKURIKULER",
  "KUNCI_RAPOR",
  "RAPOR_MAPEL_TAMPIL",
]);

export async function supabaseBootstrap(academicYear: string, semester: number) {
  const currentPeriodId = periodId(academicYear, semester);
  const tables = Object.keys(tableNames) as DriveTable[];
  const entries = await Promise.all(tables.map(async (table) => {
    const filters = periodScopedTables.has(table) ? { periode_id: currentPeriodId } : {};
    // NILAI_ASAS dan RAPOR_MAPEL_TAMPIL adalah tabel baru: bila
    // migrasinya belum diterapkan di proyek Supabase, jangan sampai
    // seluruh bootstrap gagal — isinya dianggap belum ada sampai
    // tabelnya tersedia (semua baris rapor tampil seperti semula).
    if (table === "NILAI_ASAS" || table === "RAPOR_MAPEL_TAMPIL") {
      try {
        return [table, await supabaseList(table, filters)] as const;
      } catch (error) {
        if (error instanceof Error && /404|PGRST205|could not find the table/i.test(error.message)) {
          console.warn(`Tabel ${tableNames[table]} belum tersedia; isinya dianggap kosong.`);
          return [table, []] as const;
        }
        throw error;
      }
    }
    return [table, await supabaseList(table, filters)] as const;
  }));
  return {
    periodId: currentPeriodId,
    data: Object.fromEntries(entries) as DriveBootstrapData,
  };
}
