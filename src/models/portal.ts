import { fileQuery, documentAccess } from './documents';
import { ensure } from '../shared/http';
import type { Ticket } from '../shared/condominio';
export async function findTicket(db: D1Database, user: string, manager: boolean, id: number) {
  return db
    .prepare(
      'SELECT id,status,revision,elapsed_ms,running_since FROM condo_tickets WHERE id=?' +
        (manager ? '' : ' AND author_id=?'),
    )
    .bind(id, ...(manager ? [] : [user]))
    .first<Ticket>();
}
export async function readPortal(
  db: D1Database,
  user: string,
  manager: boolean,
  today: string,
  id?: number,
) {
  const allowed = manager ? '1=1' : 'author_id=?';
  const scope = manager ? [] : [user];
  const ticketQuery =
    'SELECT id, (author_id=?) AS mine, author_name, subject, category, location, description, status, elapsed_ms, running_since, created_at, updated_at, revision FROM condo_tickets WHERE ' +
    allowed;

  if (id !== undefined) {
    const [record, history] = await db.batch([
      db.prepare(ticketQuery + ' AND id=?').bind(user, ...scope, id),
      db
        .prepare(
          'SELECT m.id,m.by_management,m.status,m.message,m.created_at FROM condo_messages m JOIN condo_tickets t ON t.id=m.ticket_id WHERE t.id=?' +
            (manager ? '' : ' AND t.author_id=?') +
            ' ORDER BY m.revision',
        )
        .bind(id, ...scope),
    ]);
    ensure(record.results.length, 404, 'Chamado não encontrado.');
    return { ticket: record.results[0], messages: history.results };
  }
  const noticeQuery = db.prepare(
    'SELECT id,kind,title,body,pinned,expires,archived,created_at,updated_at,revision FROM condo_notices' +
      (manager ? '' : ' WHERE archived=0 AND (expires IS NULL OR expires>=?)') +
      ' ORDER BY pinned DESC,created_at DESC,id DESC',
  );
  const [tickets, notices, companies, docs, council] = await db.batch([
    db.prepare(ticketQuery + ' ORDER BY updated_at DESC,id DESC').bind(user, ...scope),
    manager ? noticeQuery : noticeQuery.bind(today),
    db.prepare(
      'SELECT id,name,service,start_date,end_date,employees,monthly_cents,archived,revision FROM condo_companies' +
        (manager ? '' : ' WHERE archived=0') +
        ' ORDER BY name COLLATE NOCASE,start_date DESC',
    ),
    db.prepare(fileQuery + documentAccess(manager) + ' ORDER BY d.created_at DESC'),
    db.prepare(
      'SELECT id,name,role,agency,contact,start_date,end_date,archived,revision FROM condo_council' +
        (manager ? '' : ' WHERE archived=0') +
        ' ORDER BY name',
    ),
  ]);
  return {
    manager,
    tickets: tickets.results,
    notices: notices.results,
    companies: companies.results,
    documents: docs.results,
    council: council.results,
  };
}

export function insertTicket(db: D1Database) {
  return db.prepare(`INSERT INTO condo_tickets
        (author_id,author_name,category,subject,location,description,status,created_at,updated_at,running_since)
        VALUES(?,?,?,?,?,?,'aberto',?,?,?)`);
}
export function addMessage(db: D1Database) {
  return db.prepare(`INSERT INTO condo_messages(ticket_id,by_management,author_id,status,message,created_at,revision)
          SELECT id,?,?,?,?,?,revision+1 FROM condo_tickets WHERE id=? AND revision=?`);
}
export function updateTicket(db: D1Database) {
  return db.prepare(
    'UPDATE condo_tickets SET status=?,updated_at=?,elapsed_ms=?,running_since=?,revision=revision+1 WHERE id=? AND revision=?',
  );
}
export function changeNotice(db: D1Database) {
  return db.prepare(`UPDATE condo_notices SET title=?,body=?,pinned=?,expires=?,updated_at=?,updated_by=?,revision=revision+1
          WHERE id=? AND revision=?`);
}
export function insertNotice(db: D1Database) {
  return db.prepare(`INSERT INTO condo_notices(kind,title,body,pinned,expires,updated_at,updated_by,created_at)
        VALUES(?,?,?,?,?,?,?,?)`);
}
export function changeCompany(db: D1Database) {
  return db.prepare(`UPDATE condo_companies SET name=?,service=?,start_date=?,end_date=?,employees=?,
          monthly_cents=?,updated_at=?,updated_by=?,revision=revision+1 WHERE id=? AND revision=?`);
}
export function insertCompany(db: D1Database) {
  return db.prepare(`INSERT INTO condo_companies(name,service,start_date,end_date,employees,monthly_cents,updated_at,updated_by)
        VALUES(?,?,?,?,?,?,?,?)`);
}
export function changeRepresentative(db: D1Database) {
  return db.prepare(
    'UPDATE condo_council SET name=?,role=?,agency=?,contact=?,start_date=?,end_date=?,updated_at=?,updated_by=?,revision=revision+1 WHERE id=? AND revision=?',
  );
}
export function insertRepresentative(db: D1Database) {
  return db.prepare(
    'INSERT INTO condo_council(name,role,agency,contact,start_date,end_date,updated_at,updated_by) VALUES(?,?,?,?,?,?,?,?)',
  );
}
export function archive(db: D1Database, table: 'condo_notices' | 'condo_companies' | 'condo_council') {
  return db.prepare(
    'UPDATE ' +
      table +
      ' SET archived=?,updated_at=?,updated_by=?,revision=revision+1 WHERE id=? AND revision=?',
  );
}
