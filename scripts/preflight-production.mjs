const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SESSION_SECRET",
];

const missing = required.filter((name) => !String(process.env[name] || "").trim());
const provider = String(process.env.DATABASE_PROVIDER || "").trim();
const secret = String(process.env.SUPABASE_SECRET_KEY || "").trim();
const publicKey = String(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
const sessionSecret = String(process.env.SESSION_SECRET || "").trim();

const checks = {
  provider_supabase: provider === "supabase",
  required_env_present: missing.length === 0,
  server_key_is_secret: secret.startsWith("sb_secret_") || secret.startsWith("eyJ"),
  public_key_is_publishable: publicKey.startsWith("sb_publishable_") || publicKey.startsWith("eyJ"),
  session_secret_min_32: sessionSecret.length >= 32,
  secret_not_public_key: Boolean(secret) && secret !== publicKey && !secret.startsWith("sb_publishable_"),
};

console.log(JSON.stringify({ ok: Object.values(checks).every(Boolean), checks, missing }, null, 2));
if (!Object.values(checks).every(Boolean)) process.exit(2);
