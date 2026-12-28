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

test('TURN_URLS + TURN_SECRET turn the voice relay on; half a setting or a wrong scheme leaves it off with a warning', () => {
  const on = loadConfig({ env: { ENV_FILE: 'none', TURN_URLS: 'turn:a.example:3478?transport=udp, turn:a.example:3478?transport=tcp', TURN_SECRET: 'x' }, argv: [] });
  assert.deepEqual(on.turn, { urls: ['turn:a.example:3478?transport=udp', 'turn:a.example:3478?transport=tcp'], secret: 'x' });
  const half = loadConfig({ env: { ENV_FILE: 'none', TURN_URLS: 'turn:a.example:3478' }, argv: [] });
  assert.equal(half.turn, null);
  assert.ok(half.warnings.some((w) => w.includes('TURN')));
  const wrong = loadConfig({ env: { ENV_FILE: 'none', TURN_URLS: 'https://a.example', TURN_SECRET: 'x' }, argv: [] });
  assert.equal(wrong.turn, null);
  assert.equal(loadConfig({ env: { ENV_FILE: 'none' }, argv: [] }).turn, null);
});

test('BACKUP_PING_URL is used only when it is https', () => {
  const at = (v) => loadConfig({ env: { ENV_FILE: 'none', BACKUP_PING_URL: v }, argv: [] }).backupPingUrl;
  assert.equal(at('https://hc-ping.com/abc/'), 'https://hc-ping.com/abc');
  assert.equal(at('http://hc-ping.com/abc'), null);
  assert.equal(loadConfig({ env: { ENV_FILE: 'none' }, argv: [] }).backupPingUrl, null);
});
