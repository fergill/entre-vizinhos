import type { InvoiceStore, Entry } from '../application/invoices.ts';
export function d1Invoices(db: D1Database): InvoiceStore {
  return {
    async list(recipient) {
      return (
        await db
          .prepare('SELECT id,period,issued_at FROM invoices WHERE recipient=? ORDER BY period DESC')
          .bind(recipient)
          .all<Entry>()
      ).results;
    },
    async get(id, scope) {
      const row = await db
        .prepare('SELECT period,pdf FROM invoices WHERE id=? AND (recipient=? OR ? IS NULL)')
        .bind(id, scope, scope)
        .first<{ period: string; pdf: number[] }>();
      return row ? { period: row.period, pdf: new Uint8Array(row.pdf) } : null;
    },
    async remove(id, recipient) {
      return !!(
        await db.prepare('DELETE FROM invoices WHERE id=? AND recipient=?').bind(id, recipient).run()
      ).meta.changes;
    },
    async insert({ id, period, pdf, issued_at, issued_by, recipient }) {
      const saved = await db
        .prepare(
          "INSERT INTO invoices(id,recipient,period,pdf,issued_at,issued_by) SELECT ?,id,?,?,?,? FROM members WHERE id=? AND role='resident' AND active=1 ON CONFLICT(recipient,period) DO NOTHING",
        )
        .bind(id, period, pdf, issued_at, issued_by, recipient)
        .run();
      return !!saved.meta.changes;
    },
  };
}
