import * as queries from '../models/documents';
import { ensure, field, key, Problem, result, type Bindings, type Viewer } from '../shared/http';
import { maxPDF, maxPages, maxChars } from '../shared/condominio';
import { ask } from '../services/knowledge';
export async function handleContracts(request: Request, env: Bindings, member: Viewer) {
  try {
    const db = env.DB,
      manager = member.role === 'admin' || member.manager === 1;
    const url = new URL(request.url);
    if (request.method === 'GET') {
      const id = field(url.searchParams.get('file'), 'Arquivo', 40);
      const doc = await queries
        .findReadable(db, manager)
        .bind(id)
        .first<{ id: string; title: string }>();
      ensure(doc, 404, 'Documento não encontrado.');
      const content = await env.FILES?.get('pdf:' + doc.id, 'stream');
      ensure(content, 503, 'Arquivo indisponível. Tente novamente em um minuto.');
      return new Response(content, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition':
            "attachment; filename=contrato.pdf; filename*=UTF-8''" +
            encodeURIComponent(doc.title.replace(/[\\/\r\n]/g, '-') + '.pdf').replace(/'/g, '%27'),
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'",
        },
      });
    }
    const size = Number(request.headers.get('content-length'));
    if (request.headers.get('content-type')?.startsWith('multipart/form-data;')) {
      ensure(manager, 403, 'Apenas a gestão pode anexar contratos.');
      ensure(env.FILES, 503, 'A hospedagem ainda não tem o armazenamento FILES configurado.');
      ensure(size > 0 && size <= maxPDF + 2000000, 413, 'O PDF deve ter até 10 MB.');
      const form = await request.formData();
      const company = form.get('company') === 'regulamento' ? null : key(Number(form.get('company'))),
        title = field(form.get('title'), 'Nome do documento', 100, 2);
      const file = form.get('file'),
        pages = JSON.parse(field(form.get('pages'), 'Texto das páginas', maxChars + 50000));
      ensure(
        file &&
          typeof file !== 'string' &&
          file.size > 6 &&
          file.size <= maxPDF &&
          file.name.toLowerCase().endsWith('.pdf'),
        400,
        'Selecione um PDF de até 10 MB.',
      );
      ensure((await file.slice(0, 5).text()) === '%PDF-', 400, 'O arquivo não é um PDF válido.');
      ensure(
        Array.isArray(pages) &&
          pages.length > 0 &&
          pages.length <= maxPages &&
          pages.every((x) => typeof x === 'string' && !x.includes('\0')) &&
          pages.join('').length <= maxChars,
        400,
        'Confira o texto e o número de páginas.',
      );
      if (company !== null)
        ensure(
          await queries.activeCompany(db).bind(company).first(),
          404,
          'Ficha de empresa não encontrada.',
        );
      const id = crypto.randomUUID(),
        missing = pages.filter((s) => !s.trim()).length,
        scan = form.get('scanned') === 'yes' ? 1 : 0;
      const used = await queries.usedBytes(db).first<{ total: number }>();
      ensure(
        (used?.total || 0) + file.size < 900000000,
        413,
        'O espaço reservado para contratos está cheio.',
      );
      await env.FILES.put('pdf:' + id, await file.arrayBuffer());
      try {
        await db.batch([
          queries
            .saveMetadata(db)
            .bind(
              id,
              company,
              title,
              pages.length,
              file.size,
              scan,
              missing,
              form.get('shared') === 'yes' ? 1 : 0,
              member.id,
              new Date().toISOString(),
            ),
          queries.indexPages(db).bind(id, JSON.stringify(pages)),
        ]);
      } catch (e) {
        await env.FILES.delete('pdf:' + id);
        throw e;
      }
      return result({ id, missing }, 201);
    }
    ensure(size < 5000, 413, 'Conteúdo muito longo.');
    const raw = await request.text();
    ensure(raw.length < 5000, 413, 'Conteúdo muito longo.');
    const b = JSON.parse(raw);
    ensure(b && typeof b === 'object', 400, 'Dados inválidos.');
    if (b.action === 'ask') {
      return result(
        await ask(
          env,
          member,
          field(b.question, 'Pergunta', 350, 3),
          b.company == null ? null : key(b.company),
          b.doc ? field(b.doc, 'Documento', 40) : null,
          b.ai === true,
          b.rules === true,
        ),
      );
    }
    ensure(manager, 403, 'Apenas a gestão pode alterar documentos.');
    const id = field(b.id, 'Documento', 40);
    ensure(await queries.findDocument(db).bind(id).first(), 404, 'Documento não encontrado.');
    if (b.action === 'share' && typeof b.shared === 'boolean') {
      await queries
        .changeVisibility(db)
        .bind(b.shared ? 1 : 0, id)
        .run();
    } else if (b.action === 'remove') {
      ensure(env.FILES, 503, 'Armazenamento indisponível.');
      await queries.restrict(db).bind(id).run();
      await env.FILES.delete('pdf:' + id);
      await db.batch([queries.removePages(db).bind(id), queries.removeMetadata(db).bind(id)]);
    } else throw new Problem(400, 'Ação inválida.');
    return result({ ok: true });
  } catch (e) {
    if (e instanceof Problem) return result({ error: e.message }, e.code);
    if (e instanceof SyntaxError) return result({ error: 'Dados inválidos.' }, 400);
    return result({ error: 'Não foi possível processar o contrato. Tente novamente.' }, 503);
  }
}
