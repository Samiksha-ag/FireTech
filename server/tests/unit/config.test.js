import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadConfig } from '../../src/config/index.js';

test('ENV_FILE points at another env file, and real environment variables still win', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'firetech-config-'));
  try {
    const file = path.join(dir, 'firetech.env');
    await writeFile(file, '# test\nMONGODB_URI=mongodb://example.invalid/db\nPORT=4100\n');
    const config = loadConfig({ env: { ENV_FILE: file, PORT: '4200' }, argv: [] });
    assert.equal(config.mongoUri, 'mongodb://example.invalid/db');
    assert.equal(config.port, 4200);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('ENV_FILE=none reads no env file at all', () => {
  const config = loadConfig({ env: { ENV_FILE: 'none' }, argv: [] });
  assert.equal(config.mongoUri ?? null, null);
});

test('SHOWDOWN_TIME_UTC and WAR_TIME_UTC move the Daily Showdown and the College War; nonsense keeps the defaults', () => {
  const config = loadConfig({ env: { ENV_FILE: 'none', SHOWDOWN_TIME_UTC: '09:15', WAR_TIME_UTC: 'wed 10:00' }, argv: [] });
  assert.equal(config.showdownStartUtcMinutes, 9 * 60 + 15);
  assert.deepEqual(config.warSchedule, { weekday: 3, startUtcMinutes: 600 });
  const bad = loadConfig({ env: { ENV_FILE: 'none', SHOWDOWN_TIME_UTC: '25:00', WAR_TIME_UTC: 'Sunday 8pm' }, argv: [] });
  assert.deepEqual([bad.showdownStartUtcMinutes, bad.warSchedule], [null, null]);
  assert.ok(bad.warnings.some((w) => w.startsWith('WAR_TIME_UTC')));
});
