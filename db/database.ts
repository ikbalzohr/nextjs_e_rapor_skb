import { getSiteEnvironment } from "./runtime";
import * as drive from "./drive-api";
import * as supabase from "./supabase-api";

export {
  atpFromSheets,
  booleanValue,
  cleanObjectiveDescription,
  entityId,
  nextNumericId,
  numberValue,
  numericId,
  periodId,
  text,
} from "./drive-api";

export type {
  DriveBootstrapData,
  DriveOperation,
  DriveTable,
  SheetRow,
} from "./drive-api";

export type DatabaseProvider = "google-drive" | "supabase";

export function databaseProvider(): DatabaseProvider {
  const value = getSiteEnvironment().DATABASE_PROVIDER?.trim().toLowerCase();
  if (!value || value === "supabase") return "supabase";
  if (value === "google-drive") return "google-drive";
  throw new Error(`DATABASE_PROVIDER tidak valid: ${value}`);
}

export function databaseProviderLabel() {
  return databaseProvider() === "supabase" ? "Supabase PostgreSQL" : "Google Drive";
}

export async function driveBootstrap(academicYear: string, semester: number) {
  return databaseProvider() === "supabase"
    ? supabase.supabaseBootstrap(academicYear, semester)
    : drive.driveBootstrap(academicYear, semester);
}

export async function driveList(table: drive.DriveTable, filters: drive.SheetRow = {}) {
  return databaseProvider() === "supabase"
    ? supabase.supabaseList(table, filters)
    : drive.driveList(table, filters);
}

export async function driveUpsert(
  table: drive.DriveTable,
  record: drive.SheetRow,
  keys: string[],
  context: drive.SheetRow = {},
) {
  return databaseProvider() === "supabase"
    ? supabase.supabaseUpsert(table, record, keys, context)
    : drive.driveUpsert(table, record, keys, context);
}

export async function driveDelete(
  table: drive.DriveTable,
  where: drive.SheetRow,
  context: drive.SheetRow = {},
) {
  return databaseProvider() === "supabase"
    ? supabase.supabaseDelete(table, where, context)
    : drive.driveDelete(table, where, context);
}

export async function driveTransaction(operations: drive.DriveOperation[], context: drive.SheetRow = {}) {
  return databaseProvider() === "supabase"
    ? supabase.supabaseTransaction(operations, context)
    : drive.driveTransaction(operations, context);
}
