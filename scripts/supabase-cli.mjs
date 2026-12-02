import { spawnSync } from "node:child_process";

const action = process.argv[2] || "check";
const ref = String(process.env.SUPABASE_PROJECT_REF || "rkrniqhgdkdlpftlpaxk").trim();
const token = String(process.env.SUPABASE_ACCESS_TOKEN || "").trim();
const password = String(process.env.SUPABASE_DB_PASSWORD || "").trim();
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

function requireToken() {
  if (!token) {
    console.error("SUPABASE_ACCESS_TOKEN belum diisi di .env.supabase-cli.local");
    process.exit(2);
  }
}

function requirePassword() {
  if (!password) {
    console.error("SUPABASE_DB_PASSWORD belum diisi di .env.supabase-cli.local");
    process.exit(2);
  }
}

function run(args) {
  const result = spawnSync(npx, ["--yes", "supabase@latest", ...args], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      SUPABASE_ACCESS_TOKEN: token,
      SUPABASE_DB_PASSWORD: password,
    },
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);
}

if (action === "check") {
  console.log(JSON.stringify({
    ok: Boolean(token && password && ref),
    project_ref: ref,
    access_token_configured: Boolean(token),
    database_password_configured: Boolean(password),
  }, null, 2));
  process.exit(token && password && ref ? 0 : 2);
}

requireToken();

if (action === "projects") {
  run(["projects", "list", "--output", "json"]);
} else if (action === "link") {
  requirePassword();
  run(["link", "--project-ref", ref]);
} else if (action === "migrations") {
  requirePassword();
  run(["migration", "list", "--linked"]);
} else if (action === "dry-run") {
  requirePassword();
  run(["db", "push", "--linked", "--dry-run"]);
} else if (action === "push") {
  requirePassword();
  run(["db", "push", "--linked"]);
} else if (action === "repair-initial") {
  requirePassword();
  run(["migration", "repair", "--linked", "--status", "applied", "20260921105000"]);
} else {
  console.error("Unknown action:", action);
  process.exit(2);
}
