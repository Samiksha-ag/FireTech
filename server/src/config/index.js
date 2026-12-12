import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export function loadConfig({ env = process.env, argv = process.argv } = {}) {
  return Object.freeze({
    port: Number(env.PORT ?? 3000),
    /** Opt-in by flag, never by default, so a forgotten NODE_ENV cannot open it in production. */
    devAuth: argv.includes('--dev-auth'),
    corsOrigins: (env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
    contentDir: env.CONTENT_DIR ?? path.join(repoRoot, 'content', 'questions'),
  });
}
