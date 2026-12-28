// All configuration comes from the environment (and server/.env in development).
// Production refuses to start with unsafe settings rather than running insecurely.
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const repoRoot = path.resolve(serverRoot, '..');

/** Minimal .env reader (KEY=value lines, # comments). Real environment variables win. */
export function readDotEnv(file) {
  if (!file || !existsSync(file)) return {};
  const out = {};
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    let value = line.slice(i + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    out[line.slice(0, i).trim()] = value;
  }
  return out;
}

/** ENV_FILE picks another env file (say, on a server); ENV_FILE=none reads none at all. */
function defaultDotEnvFile(env) {
  if (env.ENV_FILE === 'none') return null;
  return env.ENV_FILE ? path.resolve(env.ENV_FILE) : path.join(serverRoot, '.env');
}

export function loadConfig({ env = process.env, argv = process.argv, dotEnvFile = defaultDotEnvFile(env) } = {}) {
  const e = { ...readDotEnv(dotEnvFile), ...env };
  const production = e.NODE_ENV === 'production';
  const devAuth = argv.includes('--dev-auth');
  const problems = [];
  const warnings = [];

  if (production && devAuth) problems.push('--dev-auth is not allowed in production');
  let jwtSecret = e.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    if (production) problems.push('JWT_SECRET must be set to at least 32 random characters');
    else {
      jwtSecret = randomBytes(32).toString('hex');
      warnings.push('JWT_SECRET not set: using a random one, so sign-ins end when the server restarts');
    }
  }
  let mongoUri = e.MONGODB_URI || null;
  if (production && !mongoUri) problems.push('MONGODB_URI must be set in production');
  if (devAuth && mongoUri) {
    warnings.push('--dev-auth uses in-memory storage; MONGODB_URI is ignored so dev players can never touch real accounts');
    mongoUri = null;
  }
  if (!mongoUri && !production) warnings.push('no database: accounts and progress live in memory and vanish on restart');
  // Password-reset email over SMTP (Gmail: smtp.gmail.com, an App Password).
  // Without it, development prints reset links to the log and production turns reset off.
  let smtp = null;
  if (e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS) {
    const port = Number(e.SMTP_PORT ?? 465);
    smtp = Object.freeze({
      host: e.SMTP_HOST,
      port,
      secure: (e.SMTP_SECURE ?? String(port === 465)) === 'true',
      user: e.SMTP_USER,
      pass: e.SMTP_PASS.replace(/\s+/g, ''), // Google shows App Passwords in groups of four
      from: e.MAIL_FROM || `FireTech <${e.SMTP_USER}>`,
    });
  } else if (production) {
    warnings.push('SMTP_HOST / SMTP_USER / SMTP_PASS not set: password reset is off');
  }
  // Voice relay for players whose network blocks direct calls (coturn with use-auth-secret).
  // Unset: voice still works over STUN for most networks. See deploy/DEPLOY.md.
  let turn = null;
  if (e.TURN_URLS && e.TURN_SECRET) {
    const urls = e.TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean);
    if (urls.every((u) => /^turns?:/.test(u))) turn = Object.freeze({ urls: Object.freeze(urls), secret: e.TURN_SECRET });
    else warnings.push('TURN_URLS must be turn: or turns: addresses, comma-separated: voice relay is off');
  } else if (e.TURN_URLS || e.TURN_SECRET) {
    warnings.push('TURN_URLS and TURN_SECRET go together: voice relay is off');
  }
  // Daily Showdown time, 'HH:MM' in UTC. Unset: the default in shared/constants/showdown.js.
  let showdownStartUtcMinutes = null;
  if (e.SHOWDOWN_TIME_UTC) {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(e.SHOWDOWN_TIME_UTC.trim());
    if (m) showdownStartUtcMinutes = Number(m[1]) * 60 + Number(m[2]);
    else warnings.push('SHOWDOWN_TIME_UTC must look like 15:30 (UTC): using the default time');
  }
  // College War time, 'Sun 14:30' (weekday, then HH:MM in UTC). Unset: the default in shared/constants/war.js.
  let warSchedule = null;
  if (e.WAR_TIME_UTC) {
    const m = /^(sun|mon|tue|wed|thu|fri|sat)\s+([01]\d|2[0-3]):([0-5]\d)$/i.exec(e.WAR_TIME_UTC.trim());
    if (m) warSchedule = { weekday: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1].toLowerCase()), startUtcMinutes: Number(m[2]) * 60 + Number(m[3]) };
    else warnings.push('WAR_TIME_UTC must look like Sun 14:30 (UTC): using the default time');
  }
  const corsOrigins = (e.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean);

  if (problems.length) throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);

  const sameSite = (e.COOKIE_SAMESITE ?? 'lax').toLowerCase();
  return Object.freeze({
    production,
    port: Number(e.PORT ?? 3000),
    devAuth,
    jwtSecret,
    mongoUri,
    cookie: Object.freeze({
      secure: e.COOKIE_SECURE ? e.COOKIE_SECURE === 'true' : production,
      sameSite: ['lax', 'strict', 'none'].includes(sameSite) ? sameSite : 'lax',
    }),
    trustProxy: e.TRUST_PROXY ? (e.TRUST_PROXY === 'true' ? true : Number(e.TRUST_PROXY) || e.TRUST_PROXY) : false,
    corsOrigins,
    smtp,
    turn,
    /** Where players open the game: the base of links in emails. */
    appUrl: (e.APP_URL || corsOrigins[0] || 'http://localhost:5173').replace(/\/+$/, ''),
    showdownStartUtcMinutes,
    warSchedule,
    contentDir: e.CONTENT_DIR ?? path.join(repoRoot, 'content', 'questions'),
    /** scripts/backup.js pings it after each nightly backup (DEPLOY.md, "Backups"); https only. */
    backupPingUrl: /^https:\/\//.test(e.BACKUP_PING_URL ?? '') ? e.BACKUP_PING_URL.replace(/\/+$/, '') : null,
    warnings: Object.freeze(warnings),
  });
}
