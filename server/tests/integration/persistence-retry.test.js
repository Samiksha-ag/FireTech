import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { startHarness } from './harness.js';
import { MemoryPersistence } from '../../src/services/persistence.js';

/** A database that fails the first `failures` snapshot writes, like an Atlas blip. */
class FlakyPersistence extends MemoryPersistence {
  constructor(failures) {
    super();
    this.failures = failures;
    this.attempts = 0;
  }
  async saveSnapshot(matchId, snapshot) {
    this.attempts++;
    if (this.failures-- > 0) throw new Error('connection operation buffering timed out');
    return super.saveSnapshot(matchId, snapshot);
  }
}

function recordingLog() {
  const lines = [];
  const add = (level) => (msg) => lines.push(`${level}: ${msg}`);
  return { lines, info: add('info'), warn: add('warn'), error: add('error') };
}

async function formMatchWith(persistence, writeRetryDelaysMs) {
  const log = recordingLog();
  const h = await startHarness({ persistence, log, writeRetryDelaysMs });
  const players = [await h.player('100000071', 'tia'), await h.player('100000072', 'raj')];
  const found = await h.formMatch(players);
  await h.app.service.flush();
  return { h, log, found };
}

describe('database writes survive short outages', () => {
  test('a failed write is retried until it lands, in order', async () => {
    const persistence = new FlakyPersistence(2);
    const { h, log, found } = await formMatchWith(persistence, [1, 1, 1]);
    try {
      assert.ok(persistence.snapshots.has(found.matchId), 'the snapshot was saved on the third try');
      assert.equal(log.lines.filter((l) => l === 'warn: persistence write failed, retrying').length, 2);
      assert.equal(log.lines.filter((l) => l.startsWith('error:')).length, 0, 'nothing was given up');
    } finally {
      await h.stop();
    }
  });

  test('after the last retry the error is logged, and the game carries on', async () => {
    const persistence = new FlakyPersistence(Infinity);
    const { h, log, found } = await formMatchWith(persistence, [1]);
    try {
      assert.equal(persistence.snapshots.size, 0);
      assert.ok(log.lines.includes('error: persistence write failed'));
      assert.equal(h.app.service.matchIdFor('100000071'), found.matchId, 'the match itself is unaffected');
    } finally {
      await h.stop();
    }
  });
});
