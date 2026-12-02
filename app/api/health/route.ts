import { databaseProviderLabel, driveList } from "../../../db/database";

export async function GET() {
  const startedAt = Date.now();
  try {
    const periods = await driveList("PERIODE");
    return Response.json({
      ok: true,
      service: "E-Rapor SKB Buol",
      database: databaseProviderLabel(),
      periodCount: periods.length,
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
    }, {
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return Response.json({
      ok: false,
      service: "E-Rapor SKB Buol",
      database: databaseProviderLabel(),
      checkedAt: new Date().toISOString(),
    }, {
      status: 503,
      headers: { "cache-control": "no-store" },
    });
  }
}
