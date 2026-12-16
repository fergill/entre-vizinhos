import { readFile, readdir, writeFile } from 'node:fs/promises';
// SQL migration files contain statements without semicolons in strings or triggers.
const statements = [];
for (const name of (await readdir('migrations')).filter((n) => n.endsWith('.sql')).sort()) {
  const sql = await readFile('migrations/' + name, 'utf8');
  statements.push(
    ...sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}
await writeFile('src/models/schema.generated.json', JSON.stringify(statements, null, 2));
