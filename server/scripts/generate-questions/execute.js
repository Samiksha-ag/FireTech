// Runs generated snippets for real, so every answer key comes from an actual
// interpreter and not only from the template's model of it. Dev tooling only:
// ranked matches never execute code (PRD); this runs once, offline, on code
// the templates wrote themselves.
import { execFile } from 'node:child_process';

const PYTHON = process.env.PYTHON ?? 'python';

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 10_000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${cmd} failed: ${stderr || err.message}`));
      else resolve(stdout);
    });
  });
}

/** Output as a question shows it: trailing whitespace dropped, lines joined by spaces. */
export const normalizeOutput = (stdout) => stdout.replace(/\r/g, '').trimEnd().split('\n').join(' ');

export async function runSnippet(language, code) {
  if (language === 'javascript') return normalizeOutput(await run(process.execPath, ['-e', code]));
  if (language === 'python') return normalizeOutput(await run(PYTHON, ['-I', '-c', code]));
  throw new Error(`No runner for ${language}`);
}

export async function pythonAvailable() {
  try {
    await run(PYTHON, ['-I', '-c', 'print(1)']);
    return true;
  } catch {
    return false;
  }
}

/** Runs everything with bounded parallelism; resolves to outputs in input order. */
export async function runAll(snippets, concurrency = 6) {
  const out = new Array(snippets.length);
  let next = 0;
  async function worker() {
    while (next < snippets.length) {
      const i = next++;
      out[i] = await runSnippet(snippets[i].language, snippets[i].code);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, snippets.length) }, worker));
  return out;
}
