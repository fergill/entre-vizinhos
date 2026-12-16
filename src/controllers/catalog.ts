import * as queries from '../models/catalog';
import { type Env, type Member, json, field, body } from '../services/session';
import { catalog, importedDirectory } from '../models/catalog';
import { categories } from '../shared/catalog';
export async function directory(request: Request, env: Env, user: Member) {
  const method = request.method;
  if (method === 'GET') return json(await catalog(env));
  if (method === 'POST') {
    const imported = await importedDirectory(env.DB);
    const b = await body(request),
      id = crypto.randomUUID(),
      now = new Date().toISOString();
    if (b.kind === 'professional') {
      const name = field(b.name, 100),
        category = field(b.category, 40),
        specialty = field(b.specialty, 180),
        raw = field(b.phone, 30).replace(/\D/g, '');
      const phone = raw.length === 10 || raw.length === 11 ? '55' + raw : raw;
      if (
        !name ||
        !categories.includes(category) ||
        !specialty ||
        !/^55\d{10,11}$/.test(phone) ||
        b.contactConsent !== true
      )
        return json(
          { error: 'Preencha os campos e confirme a autorização para compartilhar o contato.' },
          400,
        );
      const existing = await queries.byPhone(env.DB).bind(phone).first();
      if (existing || imported.some((p) => p.phone === phone || p.phones?.includes(phone)))
        return json(
          { error: 'Esse telefone já está no catálogo. Procure o profissional para avaliar.' },
          409,
        );
      await queries
        .insertProfile(env.DB)
        .bind(id, name, category, specialty, phone, user.id, now)
        .run();
    } else if (b.kind === 'review') {
      const pro = field(b.professional_id, 80),
        author = field(b.author, 50) || user.name,
        service = field(b.service, 140),
        date = field(b.service_date, 10),
        comment = field(b.comment, 1200),
        rating = b.rating;
      if (
        !Number.isInteger(rating) ||
        Number(rating) < 1 ||
        Number(rating) > 5 ||
        !pro ||
        !service ||
        comment.length < 10 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        date > now.slice(0, 10) ||
        b.actualService !== true
      )
        return json(
          { error: 'Informe nota, serviço, data válida e relato; confirme que contratou o serviço.' },
          400,
        );
      if (!(await queries.byId(env.DB).bind(pro).first())) {
        const seed = imported.find((p) => p.id === pro);
        if (!seed) return json({ error: 'Profissional não encontrado.' }, 404);
        await queries
          .insertImported(env.DB)
          .bind(
            seed.id,
            seed.name,
            seed.category,
            seed.specialty,
            seed.phone,
            'whatsapp-import',
            seed.created_at,
          )
          .run();
      }
      await queries
        .upsertReview(env.DB)
        .bind(id, pro, user.id, author, rating, service, date, comment, now)
        .run();
    } else return json({ error: 'Ação inválida.' }, 400);
    return json({ ok: true }, 201);
  }
  return json({ error: 'Método inválido.' }, 405);
}
