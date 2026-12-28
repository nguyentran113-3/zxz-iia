import { createClient } from '@libsql/client/web';
import app from './_worker.js';

let db;
function makeDB() {
  const c = createClient({ url: process.env.TURSO_URL, authToken: process.env.TURSO_TOKEN });
  const stmt = (sql, args = []) => {
    const run = () => c.execute({ sql, args });
    return {
      sql, args,
      bind: (...a) => stmt(sql, a),
      first: async () => (await run()).rows[0] ?? null,
      all: async () => ({ results: (await run()).rows }),
      run: async () => ({ meta: { changes: (await run()).rowsAffected } })
    };
  };
  return { prepare: sql => stmt(sql), batch: list => c.batch(list.map(s => ({ sql: s.sql, args: s.args })), 'write') };
}

export default {
  async fetch(req) {
    db ||= makeDB();
    const h = new Headers(req.headers);
    // IP do Vercel cung cấp, ghi đè để người dùng không giả mạo được
    h.set('CF-Connecting-IP', req.headers.get('x-real-ip') || '0');
    const url = new URL(req.url);
    url.protocol = 'https:';
    url.host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    url.port = '';
    const path = url.searchParams.get('__p');
    if (path !== null) { url.pathname = '/' + path; url.searchParams.delete('__p'); }
    const init = { method: req.method, headers: h };
    if (req.method === 'POST') { init.body = req.body; init.duplex = 'half'; }
    return app.fetch(new Request(url, init), {
      DB: db, PEPPER: process.env.PEPPER,
      TURNSTILE_SITE: process.env.TURNSTILE_SITE, TURNSTILE_SECRET: process.env.TURNSTILE_SECRET
    });
  }
};

