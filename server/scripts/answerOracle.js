// Dev and test tooling only. The server never sends answer keys, so a scripted
// client that needs to answer correctly looks the question up in the content
// files it has on disk, by prompt + code. Never import this from server/src.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const keyOf = (prompt, codeBlock) => `${prompt}\u0000${codeBlock ?? ''}`;

export async function loadAnswerOracle(contentDir) {
  const correctText = new Map();
  for (const file of (await readdir(contentDir)).filter((f) => f.endsWith('.json'))) {
    for (const q of JSON.parse(await readFile(path.join(contentDir, file), 'utf8'))) {
      correctText.set(keyOf(q.prompt, q.codeBlock), q.options.find((o) => o.id === q.correctOptionId).text);
    }
  }
  return {
    /** @returns {{ correct: string | null, wrong: string | null }} option ids, as the client sees them */
    optionsFor(question) {
      const text = correctText.get(keyOf(question.prompt, question.codeBlock));
      const correct = question.options.find((o) => o.text === text)?.id ?? null;
      const wrong = question.options.find((o) => o.id !== correct)?.id ?? null;
      return { correct, wrong };
    },
  };
}
