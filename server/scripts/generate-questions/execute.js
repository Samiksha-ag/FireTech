// Runs generated snippets for real, so every answer key comes from an actual
// interpreter and not only from the template's model of it. Dev tooling only:
// ranked matches never execute code (PRD); this runs once, offline, on code
// the templates wrote themselves.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PYTHON = process.env.PYTHON ?? 'python';
const CXX = process.env.CXX ?? 'g++';
const JAVA = process.env.JAVA ?? 'java';

/** C++ questions are shown without these lines; every snippet is compiled with them. */
export const CPP_PRELUDE =
  '#include <iostream>\n#include <string>\n#include <vector>\n#include <map>\n#include <set>\n#include <stack>\n#include <queue>\n#include <deque>\n#include <algorithm>\n#include <numeric>\n#include <climits>\n#include <functional>\n#include <utility>\nusing namespace std;\n\n';

// Generous: `java` compiles in memory on every run (~2 s alone), and a busy laptop
// running eight of them beside g++ compiles can take several times that.
const RUN_TIMEOUT_MS = 60_000;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: RUN_TIMEOUT_MS, windowsHide: true }, (err, stdout, stderr) => {
      if (err?.killed) reject(Object.assign(new Error(`${cmd} timed out after ${RUN_TIMEOUT_MS / 1000} s: ${args.at(-1)}`), { timedOut: true }));
      else if (err) reject(new Error(`${cmd} failed: ${stderr || err.message}`));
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
  if (language === 'java') return normalizeOutput(await runJava(code));
  throw new Error(`No runner for ${language}`);
}

// Each snippet compiles in its own folder under one per-run folder. Windows keeps
// a just-run .exe locked for a moment (antivirus scan), so the whole tree is
// removed once at the end, by cleanupRunners(), when nothing is locked any more.
let workDir = null;
let snippetNo = 0;

async function runCpp(code) {
  workDir ??= mkdtemp(path.join(tmpdir(), 'firetech-run-'));
  const dir = path.join(await workDir, String(snippetNo++));
  await mkdir(dir);
  const src = path.join(dir, 'main.cpp');
  const exe = path.join(dir, 'main.exe');
  await writeFile(src, CPP_PRELUDE + code);
  await run(CXX, ['-std=c++14', '-O0', '-Wall', '-o', exe, src]);
  return run(exe, []);
}

/** Java questions show `main` and static helpers; they run inside a Main class. */
export const javaProgram = (code) => `import java.util.*;\n\npublic class Main {\n${code}\n}\n`;

async function runJava(code) {
  workDir ??= mkdtemp(path.join(tmpdir(), 'firetech-run-'));
  const dir = path.join(await workDir, String(snippetNo++));
  await mkdir(dir);
  const src = path.join(dir, 'Main.java');
  await writeFile(src, javaProgram(code));
  return run(JAVA, [src]); // source-file mode: compiles in memory and runs (JDK 16+: set 2 uses records)
}

export async function cleanupRunners() {
  if (workDir) {
    const dir = await workDir;
    workDir = null;
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
  }
  // Folders an earlier run couldn't remove (a locked .exe) are swept once they are an hour old.
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const name of await readdir(tmpdir()).catch(() => [])) {
    if (!/^firetech-(run|cpp)-/.test(name)) continue;
    const dir = path.join(tmpdir(), name);
    const old = await stat(dir).then((s) => s.mtimeMs < cutoff, () => false);
    if (old) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

const works = (cmd, args) => run(cmd, args).then(() => true, () => false);
export const pythonAvailable = () => works(PYTHON, ['-I', '-c', 'print(1)']);
export const cppAvailable = () => works(CXX, ['--version']);
export const javaAvailable = () => works(JAVA, ['-version']);

/** Runs everything with bounded parallelism; resolves to outputs in input order. */
export async function runAll(snippets, concurrency = 6) {
  const out = new Array(snippets.length);
  let next = 0;
  async function worker() {
    while (next < snippets.length) {
      const i = next++;
      const { language, code } = snippets[i];
      // A stall on a busy machine (an antivirus scan, a paused JVM) gets one more
      // try; a snippet that really never ends times out twice and fails the run.
      out[i] = await runSnippet(language, code).catch((err) => {
        if (!err.timedOut) throw err;
        console.warn(`\n${err.message}; retrying once`);
        return runSnippet(language, code);
      });
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, snippets.length) }, worker));
  return out;
}
