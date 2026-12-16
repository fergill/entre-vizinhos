import * as queries from '../models/portal';
import { roles, categories, dayInSP, parseMoney } from '../shared/condominio';
import {
  ensure,
  field,
  date,
  key,
  changed,
  Problem,
  result,
  type Bindings,
  type Viewer,
} from '../shared/http';
import { transition } from '../services/tickets';
import { readPortal, findTicket } from '../models/portal';
export async function handleCondo(request: Request, env: Bindings, member: Viewer) {
  try {
    const user = member.id,
      db = env.DB,
      url = new URL(request.url),
      owner = member.role === 'admin',
      manager = owner || member.manager === 1;
    const now = new Date(),
      stamp = now.toISOString(),
      today = dayInSP(now);
    if (request.method === 'GET') {
      const id = url.searchParams.has('ticket')
        ? key(Number(url.searchParams.get('ticket')))
        : undefined;
      const data = await readPortal(db, user, manager, today, id);
      return result(id ? data : { ...data, owner, now: stamp, today, ai: !!env.AI });
    }
    ensure(request.method === 'POST', 405, 'Método inválido.');
    ensure(request.headers.get('origin') === url.origin, 403, 'Origem inválida.');
    ensure(
      request.headers.get('content-type')?.split(';')[0].trim() === 'application/json',
      415,
      'Formato inválido.',
    );
    ensure(Number(request.headers.get('content-length')) <= 24000, 413, 'Conteúdo muito longo.');
    const raw = await request.text();
    ensure(raw.length <= 24000, 413, 'Conteúdo muito longo.');
    const b = JSON.parse(raw);
    ensure(b && typeof b === 'object' && !Array.isArray(b), 400, 'Dados inválidos.');
    if (b.action === 'createTicket') {
      const category = field(b.category, 'Categoria', 40);
      ensure((categories as readonly string[]).includes(category), 400, 'Escolha uma categoria.');
      const subject = field(b.subject, 'Assunto', 110, 3);
      const location = field(b.location, 'Local', 100);
      const description = field(b.description, 'Descrição', 2000, 5);
      const created = await queries
        .insertTicket(db)
        .bind(user, member.name, category, subject, location, description, stamp, stamp, stamp)
        .run();
      return result({ id: created.meta.last_row_id }, 201);
    }
    if (b.action === 'reply') {
      const id = key(b.id),
        revision = key(b.revision);
      const ticket = await findTicket(db, user, manager, id);
      ensure(ticket, 404, 'Chamado não encontrado.');
      changed(Number(ticket.revision === revision));
      const message = field(b.message, 'Mensagem', 2000);
      const { status, accumulated, since } = transition(ticket, b.status, manager, now);
      const [insert, update] = await db.batch([
        queries.addMessage(db).bind(manager ? 1 : 0, user, status, message, stamp, id, revision),
        queries.updateTicket(db).bind(status, stamp, accumulated, since, id, revision),
      ]);
      changed(insert.meta.changes);
      changed(update.meta.changes);
      return result({ id });
    }
    ensure(manager, 403, 'Apenas a gestão pode fazer essa alteração.');
    if (b.action === 'saveNotice') {
      const kind = b.kind === 'rule' ? 'rule' : 'notice';
      const title = field(b.title, 'Título', 120, 3);
      const body = field(b.body, 'Comunicado', 4000, 3);
      const expires = b.expires ? date(b.expires) : null;
      ensure(
        !expires || expires >= today,
        400,
        'A validade do aviso deve ser hoje ou uma data futura.',
      );
      const pinned = b.pinned === true ? 1 : 0;
      if (b.id != null) {
        const id = key(b.id);
        changed(
          (
            await queries
              .changeNotice(db)
              .bind(title, body, pinned, expires, stamp, user, id, key(b.revision))
              .run()
          ).meta.changes,
        );
        return result({ id });
      }
      const added = await queries
        .insertNotice(db)
        .bind(kind, title, body, pinned, expires, stamp, user, stamp)
        .run();
      return result({ id: added.meta.last_row_id }, 201);
    }
    if (b.action === 'saveCompany') {
      const name = field(b.name, 'Empresa', 120, 2);
      const service = field(b.service, 'Serviço', 160, 2);
      const start = date(b.start_date),
        end = b.end_date ? date(b.end_date) : null;
      ensure(!end || end >= start, 400, 'O fim do contrato deve ser igual ou posterior ao início.');
      const count = field(b.employees, 'Funcionários', 6);
      ensure(/^\d{1,6}$/.test(count), 400, 'Informe um número inteiro de funcionários.');
      const cents = parseMoney(field(b.monthly, 'Orçamento mensal', 30));
      ensure(cents !== null, 400, 'Confira o valor mensal em reais. Use, por exemplo, 1.250,50.');
      const fields = [name, service, start, end, Number(count), cents, stamp, user];
      if (b.id != null) {
        const id = key(b.id);
        changed(
          (
            await queries
              .changeCompany(db)
              .bind(...fields, id, key(b.revision))
              .run()
          ).meta.changes,
        );
        return result({ id });
      }
      const added = await queries
        .insertCompany(db)
        .bind(...fields)
        .run();
      return result({ id: added.meta.last_row_id }, 201);
    }
    if (b.action === 'savePerson') {
      const name = field(b.name, 'Nome', 90, 2),
        role = field(b.role, 'Função', 50);
      ensure((roles as readonly string[]).includes(role), 400, 'Selecione uma função.');
      const agency = field(b.agency, 'Administradora', 100, 0),
        contact = field(b.contact, 'Contato', 120, 0);
      const start = b.start_date ? date(b.start_date) : null,
        end = b.end_date ? date(b.end_date) : null;
      ensure(!end || !start || end >= start, 400, 'Confira o período do mandato.');
      const args = [name, role, agency, contact, start, end, stamp, user];
      if (b.id != null) {
        const id = key(b.id);
        changed(
          (
            await queries
              .changeRepresentative(db)
              .bind(...args, id, key(b.revision))
              .run()
          ).meta.changes,
        );
        return result({ id });
      }
      const added = await queries
        .insertRepresentative(db)
        .bind(...args)
        .run();
      return result({ id: added.meta.last_row_id }, 201);
    }
    if (b.action === 'archive') {
      const table =
        b.kind === 'notice'
          ? 'condo_notices'
          : b.kind === 'company'
            ? 'condo_companies'
            : b.kind === 'person'
              ? 'condo_council'
              : null;
      ensure(table && typeof b.archived === 'boolean', 400, 'Registro inválido.');
      changed(
        (
          await queries
            .archive(db, table)
            .bind(b.archived ? 1 : 0, stamp, user, key(b.id), key(b.revision))
            .run()
        ).meta.changes,
      );
      return result({ id: b.id });
    }
    throw new Problem(400, 'Ação inválida.');
  } catch (e) {
    if (e instanceof Problem) return result({ error: e.message }, e.code);
    if (e instanceof SyntaxError) return result({ error: 'Dados inválidos.' }, 400);
    return result({ error: 'Não foi possível acessar o condomínio. Tente novamente.' }, 503);
  }
}
