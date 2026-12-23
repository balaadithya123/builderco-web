// Fails the build if anything secret ended up in the files every visitor downloads.
// Runs automatically in `npm run build` (after the client build, before the server build).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

const DIST = process.argv[2] || "dist/spa";
if (!existsSync(DIST)) {
  console.error(`[bundle-check] ${DIST} not found. Run the client build first.`);
  process.exit(1);
}

// Server-only variables. If their VALUE shows up in the browser bundle, fail.
const SERVER_SECRET_ENVS = [
  "GEMINI_API_KEY",
  "RESEND_API_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SERVICE_KEY",
  "GOOGLE_MAPS_API_KEY",
  "OPENAI_API_KEY",
  "STRIPE_SECRET_KEY",
];

const FAIL_PATTERNS = [
  ["OpenAI/Anthropic-style secret key", /sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}/g],
  ["Stripe secret key", /sk_(?:live|test)_[A-Za-z0-9]{16,}/g],
  ["Resend API key", /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/g],
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{16,}/g],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ["AWS access key", /AKIA[0-9A-Z]{16}/g],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{36,}/g],
];
const GOOGLE_KEY = /AIza[0-9A-Za-z_-]{35}/g;
const JWT = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g;
const TEXT_EXT = new Set([".js", ".mjs", ".cjs", ".css", ".html", ".json", ".txt", ".webmanifest", ".map"]);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const mask = (value) => `${value.slice(0, 6)}...(${value.length} chars)`;
const failures = [];
const warnings = [];

const serverSecrets = SERVER_SECRET_ENVS.map((name) => [name, process.env[name]]).filter(
  ([, value]) => value && value.length >= 12,
);

for (const file of walk(DIST)) {
  const name = basename(file);
  if (name.startsWith(".env")) failures.push(`${file}: environment file is inside the public build`);
  if (extname(file) === ".map") warnings.push(`${file}: source map is public (exposes your source code)`);
  if (!TEXT_EXT.has(extname(file))) continue;
  const text = readFileSync(file, "utf8");

  for (const [envName, value] of serverSecrets) {
    if (text.includes(value)) failures.push(`${file}: contains the value of server-only ${envName}`);
  }
  for (const [label, pattern] of FAIL_PATTERNS) {
    for (const match of text.match(pattern) ?? []) failures.push(`${file}: ${label} ${mask(match)}`);
  }
  for (const token of text.match(JWT) ?? []) {
    try {
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
      if (payload.role === "service_role") failures.push(`${file}: Supabase service_role JWT ${mask(token)}`);
    } catch {
      /* not a JWT */
    }
  }
  const googleKeys = new Set(text.match(GOOGLE_KEY) ?? []);
  for (const key of googleKeys) {
    warnings.push(`${file}: Google API key ${mask(key)} is public. It must be the Maps browser key, restricted by HTTP referrer and API.`);
  }
}

for (const message of warnings) console.warn(`[bundle-check] WARN ${message}`);
if (failures.length > 0) {
  console.error("\n[bundle-check] FAILED: secrets found in the public build:");
  for (const message of failures) console.error(`  - ${message}`);
  console.error("\nMove the call to the server (/api/...), rotate the exposed key, and never put secrets in VITE_ variables.");
  process.exit(1);
}
console.log(`[bundle-check] OK: no secrets found in ${DIST}.`);
