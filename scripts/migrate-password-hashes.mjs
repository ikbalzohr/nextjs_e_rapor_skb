const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim().replace(/\/$/, "");
const SUPABASE_KEY = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
const INITIAL_STAFF_PASSWORD = "1234";
const ITERATIONS = 210000;
const SALT_BYTES = 16;

if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_KEY.startsWith("sb_publishable_")) {
  console.error("Supabase server credentials are not configured.");
  process.exit(1);
}

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt,
    iterations: ITERATIONS,
  }, key, 256);
  return `pbkdf2$${ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

async function supabase(path, init = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      "content-type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`Supabase HTTP ${response.status}: ${await response.text()}`);
  return response;
}

const response = await supabase("ptk?select=ptk_id,kata_sandi,password_hash");
const rows = await response.json();
let migrated = 0;
let alreadyHashed = 0;

for (const row of rows) {
  if (String(row.password_hash || "").trim()) {
    alreadyHashed += 1;
    continue;
  }
  const legacyPassword = String(row.kata_sandi || "").trim() || INITIAL_STAFF_PASSWORD;
  const passwordHash = await hashPassword(legacyPassword);
  await supabase(`ptk?ptk_id=eq.${encodeURIComponent(row.ptk_id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ password_hash: passwordHash, kata_sandi: null }),
  });
  migrated += 1;
}

const verifyResponse = await supabase("ptk?select=ptk_id,kata_sandi,password_hash");
const verified = await verifyResponse.json();
const plaintextRemaining = verified.filter((row) => String(row.kata_sandi || "").trim()).length;
const hashMissing = verified.filter((row) => !String(row.password_hash || "").trim()).length;

console.log(`PTK_TOTAL=${verified.length}`);
console.log(`MIGRATED=${migrated}`);
console.log(`ALREADY_HASHED=${alreadyHashed}`);
console.log(`PLAINTEXT_REMAINING=${plaintextRemaining}`);
console.log(`HASH_MISSING=${hashMissing}`);

if (plaintextRemaining || hashMissing) process.exit(2);
