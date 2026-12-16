import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server.js';
import { openStore } from '../src/store.js';

export const password = 'a long test passphrase 123';
export const origin = 'http://localhost:3000';
export const account = (email = 'student@example.test') => ({ email, password });
export const cookieFrom = (response) => response.headers.get('set-cookie').split(';')[0];

// Ports above 1023 that fetch refuses with "bad port": https://fetch.spec.whatwg.org/#port-blocking
export const refusedPorts = new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);

// Starts the server on a free port that fetch accepts and returns its base URL.
export async function listen(app) {
  for (;;) {
    app.listen(0, '127.0.0.1');
    await once(app, 'listening');
    const { port } = app.address();
    if (!refusedPorts.has(port)) return `http://127.0.0.1:${port}`;
    await new Promise((resolve) => app.close(resolve));
  }
}

export async function fixture(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'teachwiz-test-'));
  const filename = join(dir, 'app.sqlite');
  let time = Date.now();
  let store = openStore(filename);
  let app = await createApp({ store, origin, now: () => time, ...options });
  let base = await listen(app);
  t.after(async () => {
    await new Promise((resolve) => app.close(resolve));
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  return {
    get store() { return store; },
    get base() { return base; },
    filename,
    async restart() {
      await new Promise((resolve) => app.close(resolve));
      store.close();
      store = openStore(filename);
      app = await createApp({ store, origin, now: () => time, ...options });
      base = await listen(app);
    },
    advance: (ms) => { time += ms; },
    post: (route, body = {}, cookie = '', headers = {}) => fetch(`${base}/api/auth/${route}`, {
      method: 'POST', headers: { Origin: options.origin || origin, 'Content-Type': 'application/json', Cookie: cookie, ...headers },
      body: JSON.stringify(body),
    }),
    session: (cookie = '') => fetch(`${base}/api/auth/session`, { headers: { Cookie: cookie } }),
  };
}
