import { clearPasswordChangeCookie, clearSessionCookie, deleteSession } from "../../../../db/auth";

export async function POST(request: Request) {
  await deleteSession(request);
  const headers = new Headers({ "content-type": "application/json" });
  headers.append("set-cookie", clearSessionCookie);
  headers.append("set-cookie", clearPasswordChangeCookie);
  return new Response(JSON.stringify({ ok: true }), { headers });
}
