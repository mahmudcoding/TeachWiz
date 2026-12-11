import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../test-support/auth-fixture.js';
import { parseTrustProxy } from '../src/server.js';

// Short passwords fail validation with 400, but each attempt is counted first.
const attempt = (f, i, forwarded) => f.post('login', { email: `user${i}@example.test`, password: 'short' }, '', { 'X-Forwarded-For': forwarded });

test('with TRUST_PROXY=1 each forwarded client gets its own IP limit', async (t) => {
  const f = await fixture(t, { trustProxyHops: 1 });
  for (let i = 0; i < 30; i++) assert.equal((await attempt(f, i, `192.0.2.${i + 1}`)).status, 400);
  assert.equal((await attempt(f, 99, '192.0.2.99')).status, 400);
});

test('with TRUST_PROXY=1 a spoofed left-hand entry cannot change the rightmost client IP', async (t) => {
  const f = await fixture(t, { trustProxyHops: 1 });
  for (let i = 0; i < 30; i++) assert.equal((await attempt(f, i, `10.0.0.${i + 1}, 192.0.2.50`)).status, 400);
  assert.equal((await attempt(f, 99, '1.1.1.1, 192.0.2.50')).status, 429);
});

test('with TRUST_PROXY=1 an invalid forwarded entry falls back to the socket address', async (t) => {
  const f = await fixture(t, { trustProxyHops: 1 });
  for (let i = 0; i < 30; i++) assert.equal((await attempt(f, i, 'not-an-ip')).status, 400);
  assert.equal((await attempt(f, 99, 'not-an-ip')).status, 429);
});

test('TRUST_PROXY parses to a hop count from 0 to 5 and rejects anything else', () => {
  assert.equal(parseTrustProxy(undefined), 0);
  assert.equal(parseTrustProxy(''), 0);
  assert.equal(parseTrustProxy('0'), 0);
  assert.equal(parseTrustProxy('2'), 2);
  assert.equal(parseTrustProxy('5'), 5);
  for (const bad of ['-1', '6', '1.5', 'yes', 'true']) assert.throws(() => parseTrustProxy(bad), /Invalid TRUST_PROXY/);
});
