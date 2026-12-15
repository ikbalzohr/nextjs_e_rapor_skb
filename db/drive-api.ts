import { getSiteEnvironment } from "./runtime";
import type { AtpModule } from "./atp/types";

export type SheetRow = Record<string, unknown>;
export type DriveTable =
  | "PERIODE"
  | "PENGATURAN"
  | "PTK"
  | "PTK_PERIODE"
  | "ROMBEL"
  | "ROMBEL_PERIODE"
  | "WALI_KELAS"
  | "PESERTA_DIDIK"
  | "PESERTA_PERIODE"
  | "MAPEL"
  | "MAPEL_PERIODE"
  | "PENUGASAN"
  | "ATP_MODUL"
  | "TUJUAN_PEMBELAJARAN"
  | "NILAI"
  | "NILAI_ASAS"
  | "KEHADIRAN_CATATAN"
  | "EKSTRAKURIKULER"
  | "KUNCI_RAPOR"
  | "RAPOR_MAPEL_TAMPIL";

export type DriveBootstrapData = Record<DriveTable, SheetRow[]>;

type DriveResponse = {
  ok?: boolean;
  error?: string;
  data?: DriveBootstrapData;
  rows?: SheetRow[];
  result?: unknown;
  periodId?: string;
  service?: string;
  counts?: Record<string, number>;
};

export type DriveOperation =
  | { action: "upsert"; table: DriveTable; record: SheetRow; keys: string[] }
  | { action: "delete"; table: DriveTable; where: SheetRow };

function credentials() {
  const environment = getSiteEnvironment();
  const url = environment.GOOGLE_DRIVE_DB_URL?.trim();
  const apiKey = environment.GOOGLE_DRIVE_DB_API_KEY?.trim();
  if (!url || !apiKey) throw new Error("Koneksi database Google Drive belum dikonfigurasi.");
  return { url, apiKey };
}

export async function driveRequest(payload: Record<string, unknown>): Promise<DriveResponse> {
  const { url, apiKey } = credentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ ...payload, apiKey }),
      redirect: "follow",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Database Google Drive merespons HTTP ${response.status}.`);
    const data = await response.json() as DriveResponse;
    if (!data.ok) throw new Error(data.error || "Operasi database Google Drive ditolak.");
    return data;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Database Google Drive tidak merespons dalam 25 detik.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function periodId(academicYear: string, semester: number) {
  const match = academicYear.match(/^(\d{4})\/(\d{4})$/);
  if (!match || ![1, 2].includes(semester)) throw new Error("Periode tidak valid.");
  return `PER-${match[1].slice(2)}${match[2].slice(2)}-${semester}`;
}

export async function driveBootstrap(academicYear: string, semester: number) {
  const id = periodId(academicYear, semester);
  const response = await driveRequest({ action: "bootstrap", periodId: id });
  if (!response.data) throw new Error("Database Google Drive tidak mengirimkan data periode.");
  return { periodId: id, data: response.data };
}

export async function driveList(table: DriveTable, filters: SheetRow = {}) {
  const response = await driveRequest({ action: "list", table, filters });
  return response.rows ?? [];
}

export async function driveUpsert(table: DriveTable, record: SheetRow, keys: string[], context: SheetRow = {}) {
  return driveRequest({ action: "upsert", table, record, keys, context });
}

export async function driveDelete(table: DriveTable, where: SheetRow, context: SheetRow = {}) {
  return driveRequest({ action: "delete", table, where, context });
}

export async function driveTransaction(operations: DriveOperation[], context: SheetRow = {}) {
  if (!operations.length) return { ok: true };
  return driveRequest({ action: "transaction", operations, context });
}

export function text(value: unknown) {
  return value === undefined || value === null ? "" : String(value);
}

export function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function booleanValue(value: unknown) {
  return value === true || text(value).toLowerCase() === "true" || text(value) === "1";
}

export function numericId(value: unknown) {
  const match = text(value).match(/(\d+)$/);
  return match ? Number(match[1]) : 0;
}

export function entityId(prefix: string, id: number, width = 3) {
  return `${prefix}-${String(id).padStart(width, "0")}`;
}

export function nextNumericId(rows: SheetRow[], field: string) {
  return Math.max(0, ...rows.map((row) => numericId(row[field]))) + 1;
}

export function cleanObjectiveDescription(value: unknown) {
  return text(value)
    .replace(
      /\s*[\[(]\s*(?:alokasi(?:\s+waktu)?\s*[:=-]?\s*)?\d+(?:[.,]\d+)?\s*(?:jp|jam\s+pelajaran)\s*[\])]/gi,
      "",
    )
    .replace(
      /\s+(?:alokasi(?:\s+waktu)?\s*[:=-]\s*)\d+(?:[.,]\d+)?\s*(?:jp|jam\s+pelajaran)\b/gi,
      "",
    )
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

export function atpFromSheets(data: DriveBootstrapData): AtpModule[] {
  const objectivesByModule = new Map<string, SheetRow[]>();
  for (const objective of data.TUJUAN_PEMBELAJARAN ?? []) {
    const moduleId = text(objective.modul_id);
    const rows = objectivesByModule.get(moduleId) ?? [];
    rows.push(objective);
    objectivesByModule.set(moduleId, rows);
  }
  return (data.ATP_MODUL ?? []).map((module) => ({
    phase: text(module.fase) as AtpModule["phase"],
    subject: text(module.nama_mapel),
    subjectCode: text(module.kode_mapel),
    grade: text(module.kelas),
    semester: text(module.semester) as AtpModule["semester"],
    moduleId: text(module.modul_id),
    moduleOrder: numberValue(module.urutan_modul),
    moduleTitle: text(module.judul_modul),
    sourceFolder: text(module.sumber_folder),
    sourceUrl: text(module.tautan_sumber),
    objectives: (objectivesByModule.get(text(module.modul_id)) ?? [])
      .sort((a, b) => numberValue(a.urutan_tp) - numberValue(b.urutan_tp))
      .map((objective) => ({
        id: text(objective.tp_id),
        objectiveOrder: numberValue(objective.urutan_tp),
        code: text(objective.kode_tp),
        description: cleanObjectiveDescription(objective.deskripsi_tp),
        jp: numberValue(objective.jp),
      })),
  }));
}
