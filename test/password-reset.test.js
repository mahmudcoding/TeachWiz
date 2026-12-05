import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { digest, openStore } from '../src/store.js';
import { fixture, account, cookieFrom, origin } from '../test-support/auth-fixture.js';

const newPassword = 'a brand new passphrase 456';
const settled = () => new Promise((resolve) => setImmediate(resolve));

async function resetFixture(t, options = {}) {
  const sent = [];
  const f = await fixture(t, { sendPasswordReset: (message) => { sent.push(message); }, ...options });
  return Object.assign(f, {
    sent,
    async requestLink(email = account().email) {
      const response = await f.post('forgot-password', { email });
      await settled();
      return response;
    },
    tokenOf: (message) => new URL(message.url).hash.match(/^#token=([a-f0-9]{64})$/)[1],
  });
}

test('a reset link sets a new password once and signs the account out everywhere', async (t) => {
  const f = await resetFixture(t);
  const phone = cookieFrom(await f.post('signup', account()));
  const laptop = cookieFrom(await f.post('login', account()));

  const request = await f.requestLink(' Student@Example.test ');
  assert.equal(request.status, 202);
  assert.equal(f.sent.length, 1);
  assert.equal(f.sent[0].email, 'student@example.test');
  assert.equal(f.sent[0].expiresInMinutes, 30);
  assert.ok(f.sent[0].url.startsWith(`${origin}/reset-password#token=`));
  const token = f.tokenOf(f.sent[0]);

  const reset = await f.post('reset-password', { token, password: newPassword });
  assert.equal(reset.status, 200);
  assert.deepEqual(await reset.json(), { reset: true });
  assert.equal(reset.headers.get('set-cookie'), null);
  assert.equal((await f.session(phone)).status, 401);
  assert.equal((await f.session(laptop)).status, 401);
  assert.equal((await f.post('login', account())).status, 401);
  const login = await f.post('login', { email: account().email, password: newPassword });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.role, 'student');

  const reused = await f.post('reset-password', { token, password: 'yet another passphrase' });
  assert.equal(reused.status, 400);
  assert.deepEqual(await reused.json(), { error: 'This reset link is invalid or has expired. Request a new one.' });
  assert.equal((await f.post('login', { email: account().email, password: newPassword })).status, 200);
});

test('unknown and registered emails get the same answer; tokens are stored only as hashes', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  const known = await f.requestLink();
  const unknown = await f.requestLink('nobody@example.test');
  assert.equal(known.status, 202);
  assert.equal(unknown.status, 202);
  assert.deepEqual(await known.json(), await unknown.json());
  assert.equal(f.sent.length, 1);
  const token = f.tokenOf(f.sent[0]);
  const db = new DatabaseSync(f.filename, { readOnly: true });
  const rows = db.prepare('SELECT * FROM password_resets').all();
  db.close();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_hash, digest(token));
  assert.ok(!JSON.stringify(rows).includes(token));
});

test('links expire after 30 minutes, and a newer link replaces an older one', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  await f.requestLink();
  await f.requestLink();
  const [first, second] = f.sent.map(f.tokenOf);
  assert.notEqual(first, second);
  assert.equal((await f.post('reset-password', { token: first, password: newPassword })).status, 400);

  f.advance(30 * 60_000);
  assert.equal((await f.post('reset-password', { token: second, password: newPassword })).status, 400);
  assert.equal((await f.post('login', account())).status, 200);
});

test('links survive a server restart', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  await f.requestLink();
  await f.restart();
  assert.equal((await f.post('reset-password', { token: f.tokenOf(f.sent[0]), password: newPassword })).status, 200);
});

test('reset requests validate input and keep the CSRF protections', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  for (const body of [null, [], {}, { email: 'bad' }, { email: account().email, role: 'admin' }, account()]) {
    assert.equal((await f.post('forgot-password', body)).status, 400);
  }
  const token = 'a'.repeat(64);
  for (const body of [{}, { token, password: 'short' }, { token, password: 'x'.repeat(129) }, { token: 'xyz', password: newPassword },
    { token: token.toUpperCase(), password: newPassword }, { token, password: newPassword, email: account().email }]) {
    assert.equal((await f.post('reset-password', body)).status, 400);
  }
  for (const route of ['forgot-password', 'reset-password']) {
    assert.equal((await f.post(route, { email: account().email }, '', { Origin: 'https://attacker.test' })).status, 403);
    assert.equal((await f.post(route, { email: account().email }, '', { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await fetch(`${f.base}/api/auth/${route}`)).status, 405);
  }
  assert.equal(f.sent.length, 0);
  assert.equal((await f.post('login', account())).status, 200);
});

test('reset emails are limited per address, whether or not the account exists', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  for (const email of [account().email, 'nobody@example.test']) {
    for (let i = 0; i < 3; i++) assert.equal((await f.requestLink(email)).status, 202);
    const blocked = await f.requestLink(email);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), '600');
  }
  assert.equal(f.sent.length, 3);
  f.advance(600_001);
  assert.equal((await f.requestLink()).status, 202);
  assert.equal(f.sent.length, 4);
});

test('a successful reset lifts the sign-in lockout for that account', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  for (let i = 0; i < 10; i++) await f.post('login', { email: account().email, password: 'a wrong passphrase' });
  assert.equal((await f.post('login', account())).status, 429);
  await f.requestLink();
  assert.equal((await f.post('reset-password', { token: f.tokenOf(f.sent[0]), password: newPassword })).status, 200);
  assert.equal((await f.post('login', { email: account().email, password: newPassword })).status, 200);
});

test('reset links always use the configured origin, never the request Host header', async (t) => {
  const f = await resetFixture(t);
  await f.post('signup', account());
  const body = JSON.stringify({ email: account().email });
  const status = await new Promise((resolve, reject) => {
    const req = request(`${f.base}/api/auth/forgot-password`, { method: 'POST', headers: {
      Host: 'attacker.test', Origin: origin, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body),
    } }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end(body);
  });
  assert.equal(status, 202);
  await settled();
  assert.equal(new URL(f.sent[0].url).origin, origin);
});

test('a failing email sender does not break the response', async (t) => {
  const f = await fixture(t, { sendPasswordReset: () => { throw new Error('mail server down'); } });
  await f.post('signup', account());
  const errors = [];
  t.mock.method(console, 'error', (message) => errors.push(message));
  assert.equal((await f.post('forgot-password', { email: account().email })).status, 202);
  await settled();
  assert.deepEqual(errors, ['Could not send a password reset email: mail server down']);
});

test('serves the forgot-password and reset-password pages', async (t) => {
  const f = await resetFixture(t);
  for (const [path, type, text] of [
    ['/login', 'text/html', 'href="/forgot-password"'],
    ['/forgot-password', 'text/html', 'id="request-form"'],
    ['/reset-password', 'text/html', 'id="reset-form"'],
    ['/password-reset.js', 'text/javascript', '/api/auth/'],
  ]) {
    const response = await fetch(`${f.base}${path}`);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get('content-type').startsWith(type), path);
    assert.ok((await response.text()).includes(text), path);
  }
});

test('schema v6 databases migrate to v7 with accounts and sessions intact', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'teachwiz-reset-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const filename = join(dir, 'app.sqlite');
  const store = openStore(filename);
  const user = store.createUser('student@example.test', 'unused', 'student');
  store.createSession('a'.repeat(64), user.id, Date.now() + 60_000, '', Date.now());
  store.close();
  const v6 = new DatabaseSync(filename);
  v6.exec('DROP TABLE password_resets; PRAGMA user_version = 6;');
  v6.close();

  const migrated = openStore(filename);
  assert.equal(migrated.sessionUser('a'.repeat(64), Date.now()).id, user.id);
  migrated.createPasswordReset('b'.repeat(64), user.id, Date.now() + 60_000, Date.now());
  assert.equal(migrated.resetPassword('b'.repeat(64), 'new hash', Date.now()).id, user.id);
  assert.equal(migrated.findUser('student@example.test').password_hash, 'new hash');
  assert.equal(migrated.sessionUser('a'.repeat(64), Date.now()), undefined);
  migrated.close();
  const check = new DatabaseSync(filename, { readOnly: true });
  assert.equal(check.prepare('PRAGMA user_version').get().user_version, 7);
  check.close();
});
