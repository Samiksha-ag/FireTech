import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SiteStats, dayOf } from '../../src/services/siteStats.js';
import { MemoryDailyStatsRepo } from '../../src/repos/memory.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

const DAY = 86_400_000;
const CHROME = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140';

function setup() {
  const clock = new FakeClock(Date.UTC(2026, 11, 21, 10));
  const repo = new MemoryDailyStatsRepo();
  return { clock, repo, stats: new SiteStats({ repo, clock, log: silentLogger }) };
}

describe('site stats', () => {
  test('views count every load; a visitor counts once a day; crawlers not at all', async () => {
    const { stats, repo } = setup();
    for (let i = 0; i < 3; i++) stats.visit({ ip: '1.2.3.4', userAgent: CHROME });
    stats.visit({ ip: '1.2.3.4', userAgent: 'Mozilla/5.0 (iPhone) Safari' }); // another device behind the same IP
    stats.visit({ ip: '5.6.7.8', userAgent: CHROME });
    stats.visit({ ip: '9.9.9.9', userAgent: 'Googlebot/2.1' });
    stats.visit({ ip: '9.9.9.9', userAgent: 'WhatsApp/2.23 link preview' });
    stats.visit({ ip: '', userAgent: CHROME });
    stats.signup();
    stats.player('100000001');
    stats.player('100000001');
    stats.match();
    await stats.flush();
    const [row] = await repo.recent(7);
    assert.deepEqual(row, { day: '2026-12-21', views: 5, visitors: 3, players: 1, signups: 1, matches: 1 });
  });

  test('a new day starts fresh counts, and nothing about a visitor is written', async () => {
    const { stats, repo, clock } = setup();
    stats.visit({ ip: '1.2.3.4', userAgent: CHROME });
    stats.player('100000001');
    clock.advance(DAY);
    stats.visit({ ip: '1.2.3.4', userAgent: CHROME });
    stats.player('100000001');
    await stats.flush();
    const rows = await repo.recent(7);
    assert.deepEqual(rows.map((r) => [r.day, r.visitors, r.players]), [['2026-12-22', 1, 1], ['2026-12-21', 1, 1]]);
    assert.ok(!JSON.stringify(rows).includes('1.2.3.4'));
    assert.equal(dayOf(clock.now()), '2026-12-22');
  });

  test('a failed write keeps the counts for the next flush; an empty flush writes nothing', async () => {
    const { clock } = setup();
    const writes = [];
    let down = true;
    const repo = { inc: async (batch) => { if (down) throw new Error('Atlas is down'); writes.push(structuredClone([...batch])); } };
    const stats = new SiteStats({ repo, clock, log: silentLogger });
    stats.match();
    await stats.flush();
    stats.match();
    down = false;
    await stats.flush();
    await stats.flush();
    assert.deepEqual(writes, [[['2026-12-21', { matches: 2 }]]]);
  });
});
