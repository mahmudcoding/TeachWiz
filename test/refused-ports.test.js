import test from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:net';
import { fixture, refusedPorts } from '../test-support/auth-fixture.js';

// The next server that asks for any free port gets this one first, as the system could choose it.
function givePortFirst(t, port) {
  const { listen } = Server.prototype;
  t.mock.method(Server.prototype, 'listen', function (requested, ...rest) {
    return listen.call(this, port, ...rest);
  }, { times: 1 });
}

test('a test server that gets a port fetch refuses moves to another one', async (t) => {
  givePortFirst(t, 10080);
  const f = await fixture(t);
  assert.equal((await fetch(`${f.base}/api/health`)).status, 200);
});

test('a restarted test server also avoids ports fetch refuses', async (t) => {
  const f = await fixture(t);
  givePortFirst(t, 6697);
  await f.restart();
  assert.equal((await fetch(`${f.base}/api/health`)).status, 200);
});

test('every port on the refused list is one that fetch refuses', async () => {
  for (const port of refusedPorts) {
    await assert.rejects(fetch(`http://127.0.0.1:${port}`), (error) => error.cause?.message === 'bad port', String(port));
  }
});
