import { Miniflare } from 'miniflare';
import { readFile } from 'node:fs/promises';
import { randomBytes, createHash } from 'node:crypto';
import { seedExamples } from '../tests/integration/fixture.mjs';
const types = {
  html: 'text/html',
  js: 'application/javascript',
  mjs: 'application/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  wasm: 'application/wasm',
};
async function assets(request) {
  const path = new URL(request.url).pathname;
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!/^[a-zA-Z0-9_./-]+$/.test(name) || name.includes('..'))
    return new Response(null, { status: 404 });
  try {
    return new Response(await readFile('dist/' + name), {
      headers: { 'Content-Type': types[name.split('.').pop()] || 'application/octet-stream' },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

const code = () => 'ev_' + randomBytes(32).toString('base64url');
const digest = (value) => createHash('sha256').update(value).digest('hex');
export async function startLab({ port = 0, offline } = {}) {
  const admin = code();
  const domains = ['identity', 'catalog', 'condo'];
  if (offline && !domains.includes(offline)) throw Error('Use identity, catalog ou condo.');
  const serviceBindings = { ASSETS: assets };
  for (const name of domains) if (name !== offline) serviceBindings[name.toUpperCase()] = name;
  const mf = new Miniflare({
    host: '127.0.0.1',
    port,
    workers: ['gateway', ...domains]
      .filter((name) => name !== offline)
      .map((name) => ({
        name,
        modules: true,
        scriptPath: '.worker-build/services/' + name + '.js',
        compatibilityDate: '2026-05-15',
        ...(name === 'gateway' ? { serviceBindings } : { d1Databases: { DB: name } }),
        ...(name === 'identity' ? { bindings: { ADMIN_KEY_HASH: digest(admin) } } : {}),
        ...(name === 'condo' ? { kvNamespaces: { FILES: 'docs' } } : {}),
      })),
  });
  try {
    const origin = (await mf.ready).origin;
    const databases = {};
    for (const name of domains) {
      if (name === offline) continue;
      const db = (databases[name] = await mf.getD1Database('DB', name));
      const schema = await readFile('micro/' + name + '.sql', 'utf8');
      await db.batch(
        schema
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((sql) => db.prepare(sql)),
      );
    }
    if (databases.catalog) await seedExamples(databases.catalog);
    async function invite(name) {
      if (!databases.identity) return;
      const token = code();
      await databases.identity
        .prepare(
          "INSERT INTO members(id,name,role,active,access_hash,created_at) VALUES(?,?,'resident',1,?,?)",
        )
        .bind(name, name, digest(token), new Date().toISOString())
        .run();
      return token;
    }
    return {
      origin,
      admin,
      resident: await invite('Lia'),
      other: await invite('Ivo'),
      databases,
      dispose: () => mf.dispose(),
    };
  } catch (e) {
    await mf.dispose();
    throw e;
  }
}
