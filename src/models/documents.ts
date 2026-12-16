export function documentAccess(manager: boolean) {
  return manager ? '1=1' : 'd.shared=1 AND (d.company_id IS NULL OR c.archived=0)';
}
export const fileQuery =
  'SELECT d.id,d.company_id,d.title,d.pages,d.size_bytes,d.scanned,d.missing,d.shared,d.created_at FROM condo_documents d LEFT JOIN condo_companies c ON c.id=d.company_id WHERE ';

export function findReadable(db: D1Database, manager: boolean) {
  return db.prepare(
    'SELECT d.id,d.title FROM condo_documents d LEFT JOIN condo_companies c ON c.id=d.company_id WHERE d.id=? AND ' +
      documentAccess(manager),
  );
}
export function activeCompany(db: D1Database) {
  return db.prepare('SELECT id FROM condo_companies WHERE id=? AND archived=0');
}
export function usedBytes(db: D1Database) {
  return db.prepare('SELECT COALESCE(SUM(size_bytes),0) AS total FROM condo_documents');
}
export function saveMetadata(db: D1Database) {
  return db.prepare(`INSERT INTO condo_documents(id,company_id,title,pages,size_bytes,scanned,missing,shared,created_by,created_at)
            VALUES(?,?,?,?,?,?,?,?,?,?)`);
}
export function indexPages(db: D1Database) {
  return db.prepare(
    'INSERT INTO condo_pages(doc,page_number,content) SELECT ?,key+1,value FROM json_each(?) WHERE length(trim(value))>0',
  );
}
export function findDocument(db: D1Database) {
  return db.prepare('SELECT id FROM condo_documents WHERE id=?');
}
export function changeVisibility(db: D1Database) {
  return db.prepare('UPDATE condo_documents SET shared=? WHERE id=?');
}
export function restrict(db: D1Database) {
  return db.prepare('UPDATE condo_documents SET shared=0 WHERE id=?');
}
export function removePages(db: D1Database) {
  return db.prepare('DELETE FROM condo_pages WHERE doc=?');
}
export function removeMetadata(db: D1Database) {
  return db.prepare('DELETE FROM condo_documents WHERE id=?');
}

export function coverage(db: D1Database, join: string, condition: string) {
  return db.prepare('SELECT COUNT(*) AS n, SUM(d.missing) AS missing' + join + ' WHERE ' + condition);
}
export function searchPages(db: D1Database, condition: string) {
  return db.prepare(
    `SELECT COALESCE(c.name,'Regulamento do condomínio') AS company,d.title AS title,d.id AS document,CAST(p.page_number AS INTEGER) AS page,
      snippet(condo_pages,2,'','',' … ',64) AS text
      FROM condo_pages p JOIN condo_documents d ON d.id=p.doc LEFT JOIN condo_companies c ON c.id=d.company_id
      WHERE condo_pages MATCH ? AND ` +
      condition +
      ' ORDER BY bm25(condo_pages), d.created_at DESC LIMIT 5',
  );
}
export function reserveUsage(db: D1Database) {
  return db.prepare(`INSERT INTO ai_usage(day,actor,total) VALUES(?,?,1)
    ON CONFLICT(day,actor) DO UPDATE SET total=total+1 WHERE total<? RETURNING total`);
}
