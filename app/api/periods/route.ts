import { listSupportedPeriods } from "../../../db/periods";

export async function GET() {
  try {
    const periods = await listSupportedPeriods();
    return Response.json({ periods }, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Periode E-Rapor belum dapat dimuat." },
      { status: 500 },
    );
  }
}
