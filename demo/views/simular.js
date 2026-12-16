import { examples } from './ficcao.js';
(() => {
  const now = Date.now(),
    stamp = (m = 0) => new Date(now - m * 60000).toISOString();
  const data = {
    manager: true,
    owner: false,
    ai: false,
    today: new Date().toISOString().slice(0, 10),
    tickets: [
      {
        id: 14,
        mine: 1,
        subject: 'Portão da garagem fecha devagar',
        category: 'Manutenção',
        author_name: 'Visitante',
        location: 'Subsolo 1',
        description: 'O portão demora para fechar desde ontem de manhã.',
        status: 'andamento',
        running_since: stamp(1563),
        elapsed_ms: 0,
        created_at: stamp(1563),
        updated_at: stamp(86),
        revision: 2,
      },
      {
        id: 15,
        mine: 1,
        subject: 'Lâmpada queimada no hall',
        category: 'Manutenção',
        author_name: 'Visitante',
        location: 'Térreo',
        description: 'A luz ao lado do elevador não acende.',
        status: 'aberto',
        running_since: stamp(92),
        elapsed_ms: 0,
        created_at: stamp(92),
        updated_at: stamp(92),
        revision: 1,
      },
    ],
    notices: [
      {
        id: 1,
        kind: 'notice',
        title: 'Limpeza da caixa-d’água',
        body: 'Na quarta-feira, das 9h às 12h, a equipe fará a limpeza preventiva. Pode haver interrupção no abastecimento.',
        pinned: 1,
        created_at: stamp(115),
        revision: 1,
      },
      {
        id: 2,
        kind: 'notice',
        title: 'Assembleia de moradores',
        body: 'O encontro será no salão de festas, às 19h. A pauta inclui as melhorias na garagem.',
        created_at: stamp(1490),
        revision: 1,
      },
      {
        id: 3,
        kind: 'rule',
        title: 'Áreas comuns',
        body: 'Depois de usar o salão de festas, recolha o lixo e devolva as mesas à posição original.',
        created_at: stamp(2100),
        revision: 1,
      },
    ],
    companies: [
      {
        id: 1,
        name: 'Jardim Exemplo',
        service: 'Jardinagem das áreas comuns',
        start_date: '2026-01-01',
        end_date: '2030-12-31',
        employees: 2,
        monthly_cents: 380000,
        revision: 1,
      },
      {
        id: 2,
        name: 'Portaria Modelo',
        service: 'Controle de acesso',
        start_date: '2026-01-01',
        end_date: null,
        employees: 6,
        monthly_cents: 1620000,
        revision: 1,
      },
    ],
    council: ['Síndico', 'Representante da administradora', 'Subsíndico', 'Conselheiro'].map(
      (role, i) => ({
        name: ['Rafael Lima', 'Lia Alves', 'Marina Melo', 'Alex Silveira'][i],
        id: i + 1,
        role,
        contact: 'contato' + i + '@example.org',
        revision: 1,
      }),
    ),
    documents: [
      { id: 'sample', title: 'Contrato de jardinagem · Exemplo', pages: 3, company_id: 1, shared: 1 },
      { id: 'reg', title: 'Regulamento ilustrativo', pages: 2, company_id: null, shared: 1 },
    ],
  };
  const posts = {
    14: [
      {
        id: 1,
        by_management: 1,
        status: 'andamento',
        created_at: stamp(86),
        message: 'Solicitamos uma visita técnica para amanhã, às 10h.',
      },
    ],
  };
  let seq = 20;
  const fake = { session: { user: { name: 'Visitante' } }, catalog: { professionals: examples } };
  const ok = (b, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (input, params = {}) => {
    const url = new URL(input, 'https://demo.invalid/'),
      k = url.pathname.split('/').pop();
    const b = params.body ? JSON.parse(params.body) : {};
    if (k === 'session' || (k === 'catalog' && !params.body)) return ok(fake[k]);
    if (k === 'catalog' && params.body) {
      const t = stamp(),
        id = 'new-demo-' + ++seq;
      if (b.kind === 'professional') {
        examples.unshift({
          id,
          name: b.name,
          category: b.category,
          specialty: b.specialty,
          phone: '',
          reviews: [],
          history: [],
          created_at: t,
        });
        return ok({ id });
      }
      const p = examples.find((x) => x.id === b.professional_id);
      if (!p) return ok({ error: 'Exemplo não encontrado.' }, 404);
      p.reviews = [
        {
          id: 'me',
          author: b.author || 'Visitante',
          rating: Number(b.rating),
          comment: b.comment,
          service: b.service,
          service_date: b.service_date,
          created_at: t,
        },
        ...p.reviews.filter((r) => r.id !== 'me'),
      ];
      return ok({ id });
    }
    if (k === 'condominio') {
      if (!params.body) {
        const id = Number(url.searchParams.get('ticket'));
        return id
          ? ok({ ticket: data.tickets.find((t) => t.id === id), messages: posts[id] || [] })
          : ok({ ...data, now: new Date().toISOString() });
      }
      if (b.action === 'createTicket') {
        const time = new Date().toISOString(),
          id = ++seq;
        data.tickets.push({
          ...b,
          id,
          mine: 1,
          author_name: 'Visitante',
          status: 'aberto',
          elapsed_ms: 0,
          running_since: time,
          created_at: time,
          updated_at: time,
          revision: 1,
        });
        return ok({ id });
      }
      if (b.action === 'reply') {
        const t = data.tickets.find((t) => t.id === b.id),
          time = new Date().toISOString();
        if (b.status === 'resolvido' && t.running_since) {
          t.elapsed_ms += Date.now() - Date.parse(t.running_since);
          t.running_since = null;
        } else if (b.status !== 'resolvido' && !t.running_since) t.running_since = time;
        t.status = b.status;
        t.revision++;
        t.updated_at = time;
        (posts[b.id] ||= []).push({ ...b, id: ++seq, by_management: 1, created_at: time });
        return ok({});
      }
      let list =
        b.kind === 'company' ? data.companies : b.kind === 'person' ? data.council : data.notices;
      const t = list.find((x) => x.id === b.id);
      if (b.action === 'archive') {
        t.archived = b.archived;
        return ok({});
      }
      if (b.kind === 'company') {
        b.employees = +b.employees;
        b.monthly_cents = Math.round(
          100 *
            Number(
              b.monthly.includes(',') ? b.monthly.replaceAll('.', '').replace(',', '.') : b.monthly,
            ),
        );
      }
      if (t) Object.assign(t, b);
      else list.unshift({ ...b, id: ++seq, revision: 1, created_at: new Date().toISOString() });
      return ok({});
    }
    if (k === 'contratos' && b.action === 'ask') {
      const sources = [];
      if (!b.rules && b.doc !== 'reg' && /resci|aviso|prazo|cancel/i.test(b.question))
        sources.push({
          document: 'sample',
          title: 'Contrato de jardinagem · Exemplo',
          company: 'Jardim Exemplo',
          page: 3,
          text: 'O cancelamento deverá ser comunicado por escrito com aviso prévio de 30 dias.',
        });
      if (!b.company && b.doc !== 'sample' && /sil.ncio|barulho|hor.rio/i.test(b.question))
        sources.push({
          document: 'reg',
          title: 'Regulamento ilustrativo',
          company: 'Condomínio',
          page: 2,
          text: 'O período de silêncio será das 22h às 8h.',
        });
      return ok({ mode: sources.length ? 'search' : 'empty', sources });
    }
    return ok({ error: 'Esta função requer o portal conectado.' }, 400);
  };
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('button,a');
      if (
        el &&
        (el.href?.includes('/api/') ||
          /Anexar|Excluir PDF|Restringir|Liberar para moradores/.test(el.textContent))
      ) {
        e.preventDefault();
        e.stopPropagation();
        alert(
          'Nesta demonstração, os PDFs são fictícios. Use “Perguntar à IA” para pesquisar nos exemplos.',
        );
      }
    },
    true,
  );
})();
