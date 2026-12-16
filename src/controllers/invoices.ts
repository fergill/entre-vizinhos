import type { invoiceUseCases } from '../billing/application/invoices.ts';
import { isAdmin, maxBytes } from '../billing/domain/rules.ts';
import { json, type Member, body } from '../services/session';

// Faturas nunca passam pela indexação dos documentos coletivos.
export async function handleInvoices(
  request: Request,
  service: ReturnType<typeof invoiceUseCases>,
  user: Member,
) {
  const admin = isAdmin(user);
  const params = new URL(request.url).searchParams;
  const absent = () => json({ error: 'Fatura indisponível.' }, 404);
  if (request.method === 'GET') {
    const id = params.get('id');
    if (id) {
      const row = await service.get(user, id);
      if (!row) return absent();
      return new Response(new Uint8Array(row.pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'",
          'Content-Disposition': 'attachment; filename="fatura-' + row.period + '.pdf"',
        },
      });
    }
    const rows = await service.list(user, params.get('recipient'));
    return rows ? json({ invoices: rows }) : json({ error: 'Escolha o morador.' }, 400);
  }
  if (!admin) return json({ error: 'Somente a administração pode alterar faturas.' }, 403);
  if (request.headers.get('content-type')?.startsWith('application/json')) {
    const b = await body(request);
    if (b.action !== 'remove' || typeof b.id !== 'string' || typeof b.recipient !== 'string')
      return json({ error: 'Operação inválida.' }, 400);
    return (await service.remove(user, b.id, b.recipient)) ? json({ ok: true }) : absent();
  }
  const size = Number(request.headers.get('content-length'));
  if (!size || size > 1060000) return json({ error: 'Envie um PDF de até 1 MiB.' }, 413);
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'Formulário inválido.' }, 400);
  }
  const file = form.get('pdf'),
    period = form.get('period'),
    recipient = form.get('recipient');
  if (typeof recipient !== 'string' || typeof period !== 'string')
    return json({ error: 'Informe o morador e a competência.' }, 400);
  if (!file || typeof file === 'string' || file.type !== 'application/pdf')
    return json({ error: 'Envie um PDF de até 1 MiB.' }, 400);
  if (file.size > maxBytes) return json({ error: 'Arquivo muito grande.' }, 413);
  const result = await service.issue(user, { recipient, period, pdf: await file.arrayBuffer() });
  switch (result.error) {
    case 'invalid-period':
      return json({ error: 'Informe o morador e a competência.' }, 400);
    case 'invalid-pdf':
      return json({ error: 'PDF inválido.' }, 400);
    case 'too-large':
      return json({ error: 'Arquivo muito grande.' }, 413);
    case 'forbidden':
      return json({ error: 'Acesso negado.' }, 403);
    case 'conflict':
      return json({ error: 'Morador indisponível ou competência já cadastrada.' }, 409);
    default:
      return json({ id: result.id }, 201, { Location: '/api/faturas?id=' + result.id });
  }
}
