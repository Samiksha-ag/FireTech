import { test } from 'node:test';
import assert from 'node:assert/strict';

test('a page view is sent only from a production build, and never when the browser asks not to be tracked', async () => {
  const { countPageView } = await import('../src/lib/pageView.js');
  const sent = [];
  const nav = (extra = {}) => ({ sendBeacon: (url) => sent.push(url) > 0, ...extra });
  assert.equal(countPageView('https://firetech.example', { env: { PROD: false }, nav: nav() }), false);
  assert.equal(countPageView('https://firetech.example', { env: { PROD: true }, nav: nav({ doNotTrack: '1' }) }), false);
  assert.equal(countPageView('https://firetech.example', { env: { PROD: true }, nav: nav({ globalPrivacyControl: true }) }), false);
  assert.equal(countPageView('https://firetech.example', { env: { PROD: true }, nav: nav() }), true);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /\/api\/v1\/hit$/);
});
