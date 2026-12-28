import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildIdIn, newerBuildOut } from '../src/lib/appUpdate.js';

describe('new version check', () => {
  const page = (hash) => `<html><head><script type="module" crossorigin src="/assets/index-${hash}.js"></script></head></html>`;

  test('reads the main script out of the page', () => {
    assert.equal(buildIdIn(page('D1EDsDyb')), '/assets/index-D1EDsDyb.js');
    assert.equal(buildIdIn('<script type="module" src="/src/main.jsx"></script>'), null, 'the dev server has no build');
    assert.equal(buildIdIn(null), null);
  });

  test('a different build on the server is news; the same one, a failed fetch or development is not', async () => {
    const running = '/assets/index-AAAA1111.js';
    assert.equal(await newerBuildOut(running, { fetchPage: async () => page('BBBB2222') }), true);
    assert.equal(await newerBuildOut(running, { fetchPage: async () => page('AAAA1111') }), false);
    assert.equal(await newerBuildOut(running, { fetchPage: async () => null }), false);
    assert.equal(await newerBuildOut(running, { fetchPage: async () => Promise.reject(new Error('offline')) }), false);
    assert.equal(await newerBuildOut(null, { fetchPage: async () => page('BBBB2222') }), false);
  });
});
