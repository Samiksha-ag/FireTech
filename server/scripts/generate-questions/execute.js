// Runs generated snippets for real, so every answer key comes from an actual
// interpreter and not only from the template's model of it. Dev tooling only:
// ranked matches never execute code (PRD); this runs once, offline, on code
// the templates wrote themselves.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PYTHON = process.env.PYTHON ?? 'python';
const CXX = process.env.CXX ?? 'g++';

/** C++ questions are shown without these lines; every snippet is compiled with them. */
export const CPP_PRELUDE = '#include <iostream>\n#include <string>\n#include <vector>\n#include <map>\n#include <stack>\n#include <queue>\nusing namespace std;\n\n';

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
  if (language === 'cpp') return normalizeOutput(await runCpp(code));
  throw new Error(`No runner for ${language}`);
}

// Each snippet compiles in its own folder under one per-run folder. Windows keeps
// a just-run .exe locked for a moment (antivirus scan), so the whole tree is
// removed once at the end, by cleanupRunners(), when nothing is locked any more.
let workDir = null;
let snippetNo = 0;

async function runCpp(code) {
  workDir ??= mkdtemp(path.join(tmpdir(), 'firetech-cpp-'));
  const dir = path.join(await workDir, String(snippetNo++));
  await mkdir(dir);
  const src = path.join(dir, 'main.cpp');
  const exe = path.join(dir, 'main.exe');
  await writeFile(src, CPP_PRELUDE + code);
  await run(CXX, ['-std=c++14', '-O0', '-Wall', '-o', exe, src]);
  return run(exe, []);
}

export async function cleanupRunners() {
  if (!workDir) return;
  const dir = await workDir;
  workDir = null;
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}

const works = (cmd, args) => run(cmd, args).then(() => true, () => false);
export const pythonAvailable = () => works(PYTHON, ['-I', '-c', 'print(1)']);
export const cppAvailable = () => works(CXX, ['--version']);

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
