import { useEffect, useState, useRef, type ReactNode } from 'react';
import {
  Building2,
  Plus,
  House,
  ArrowUpRight,
  ClipboardList,
  Megaphone,
  BriefcaseBusiness,
  Users,
  BookOpen,
  Contact,
  MessageCircleQuestion,
  ShieldCheck,
  Check,
  LockKeyhole,
  Pin,
  Pencil,
  Archive,
  History,
  Clock3,
  Search,
  RefreshCw,
  CalendarDays,
  HandHeart,
  UserRound,
} from 'lucide-react';
import {
  statuses,
  formatDay,
  formatStamp,
  protocol,
  totals,
  money,
  contractStatus,
  elapsed,
  isLive,
  roles,
  type PortalData,
  type Ticket,
  type Company,
  type Notice,
  type Person,
} from '../shared/condominio';
import { api, Empty, Filters, StopWatch } from './shared';
import { EditForm, TicketThread, type Edit } from './Forms';
import { Documents, Upload, Questions } from '@documents';
import { Help } from './Help';
import Catalog from '@catalog';

const menu = [
  ['inicio', 'Início', House],
  ['chamados', 'Chamados', ClipboardList],
  ['avisos', 'Avisos', Megaphone],
  ['empresas', 'Empresas', BriefcaseBusiness],
  ['conselho', 'Conselho', Users],
  ['convivencia', 'Convivência', BookOpen],
  ['indicacoes', 'Indicações', Contact],
  ['perguntas', 'Perguntar à IA', MessageCircleQuestion],
] as const;
const route = () => {
  const hash = location.hash.slice(1).split('/')[0];
  if (hash === 'ajuda') return hash;
  return hash === 'profissionais' || hash === 'como-funciona'
    ? 'indicacoes'
    : menu.some((m) => m[0] === hash)
      ? hash
      : 'inicio';
};
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const selectStatus = (s: string) =>
  s === 'Vigente' || s === 'Resolvido' ? 'green' : s === 'Aberto' ? 'amber' : '';
export default function Portal({ name }: { name: string }) {
  const [page, setPage] = useState(route),
    [data, setData] = useState<PortalData>(),
    [delta, setDelta] = useState(0);
  const [problem, setProblem] = useState(''),
    [toast, setToast] = useState(''),
    [edit, setEdit] = useState<Edit | null>(null);
  const [thread, setThread] = useState<number | null>(null),
    [upload, setUpload] = useState<Company | 'rules' | null>(null);
  const [filter, setFilter] = useState(''),
    [query, setQuery] = useState(''),
    [busy, setBusy] = useState(false);
  const [companyFilter, setCompanyFilter] = useState<number | null>(null);
  const version = useRef(0);
  async function reload() {
    const request = ++version.current;
    try {
      const d = await api('/api/condominio');
      if (request !== version.current) return;
      setDelta(Date.parse(d.now) - Date.now());
      setData(d);
      setProblem('');
    } catch (e) {
      if (version.current === request) setProblem((e as Error).message);
    }
  }
  useEffect(() => {
    function change() {
      const next = route();
      setPage(next);
      setFilter('');
      setQuery('');
      setThread(null);
      setEdit(null);
      setUpload(null);
      if (next !== 'perguntas') setCompanyFilter(null);
      if (['#profissionais', '#como-funciona'].includes(location.hash))
        setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 50);
      else window.scrollTo({ top: 0, behavior: 'instant' });
      reload();
    }
    window.addEventListener('hashchange', change);
    change();
    const refresh = () => {
      if (!document.hidden) reload();
    };
    const t = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener('hashchange', change);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  function saved(msg: string) {
    setEdit(null);
    setUpload(null);
    setToast(msg);
    setFilter('');
    setQuery('');
    return reload();
  }
  async function archive(item: Notice | Company | Person, kind: 'notice' | 'company' | 'person') {
    if (
      !item.archived &&
      !confirm(
        'Arquivar este registro? Ele ficará oculto para os moradores e poderá ser restaurado pela gestão.',
      )
    )
      return;
    setBusy(true);
    try {
      await api('/api/condominio', {
        action: 'archive',
        kind,
        id: item.id,
        archived: !item.archived,
        revision: item.revision,
      });
      await saved(item.archived ? 'Registro restaurado.' : 'Registro arquivado.');
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const manager = !!data?.manager;
  const add = (what: Edit, label: string) => (
    <button className="button primary" onClick={() => setEdit(what)}>
      <Plus size={19} />
      {label}
    </button>
  );
  const head = (title: string, description: string, action?: ReactNode) => (
    <div className="ev-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
  const tools = (
    item: Notice | Company | Person,
    kind: 'notice' | 'company' | 'person',
    editor: Edit,
  ) =>
    manager ? (
      <div className="ev-actions">
        <button onClick={() => setEdit(editor)}>
          <Pencil size={15} />
          Editar
        </button>
        <button disabled={busy} onClick={() => archive(item, kind)}>
          {item.archived ? <History size={16} /> : <Archive size={16} />}
          {item.archived ? 'Restaurar' : 'Arquivar'}
        </button>
      </div>
    ) : null;
  const pending =
    data?.tickets
      .filter((t) => t.status !== 'resolvido')
      .sort((a, b) => elapsed(b, Date.now()) - elapsed(a, Date.now())) || [];
  const notices = data?.notices.filter((n) => n.kind === 'notice' && isLive(n, data.today)) || [];
  const stats = data ? totals(data.companies, data.today) : null;
  const ticketRow = (t: Ticket) => (
    <button className="ev-ticket" key={t.id} onClick={() => setThread(t.id)}>
      <div className="ev-subject">
        <div className="ev-line">
          <span className={'ev-badge ' + selectStatus(statuses[t.status])}>{statuses[t.status]}</span>
          <span>
            {protocol(t.id)} · {t.category}
          </span>
        </div>
        <h3>{t.subject}</h3>
        <span>
          {t.location} · {formatStamp(t.created_at)}
          {manager ? ' · ' + (t.mine ? 'Você' : t.author_name) : ''}
        </span>
      </div>
      <div className="ev-runtime">
        <small>{t.status === 'resolvido' ? 'Resolvido em' : 'Tempo pendente'}</small>
        <StopWatch ticket={t} delta={delta} />
      </div>
    </button>
  );
  function noteCard(n: Notice, brief = false) {
    const rule = n.kind === 'rule';
    return (
      <article className={'ev-notice' + (n.pinned ? ' featured' : '')} key={n.id}>
        <div className="ev-line">
          {!!n.pinned && (
            <span className="ev-badge green">
              <Pin size={14} />
              Fixado
            </span>
          )}
          {!!n.archived ? (
            <span className="ev-badge">Arquivado</span>
          ) : n.expires && data && n.expires < data.today ? (
            <span className="ev-badge amber">Expirado</span>
          ) : null}
          <span>{formatStamp(n.created_at)}</span>
          {n.expires && <span>Até {formatDay(n.expires)}</span>}
        </div>
        <h3>{n.title}</h3>
        <p className={brief ? 'clip' : ''}>{n.body}</p>
        {!brief && tools(n, 'notice', { kind: rule ? 'rule' : 'notice', item: n })}
      </article>
    );
  }
  function rows() {
    if (!data || !stats) return null;
    if (page === 'inicio')
      return (
        <>
          <section className="ev-hero">
            <div>
              <span className="ev-kicker">
                <CalendarDays size={15} />
                {new Intl.DateTimeFormat('pt-BR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: 'America/Sao_Paulo',
                }).format(new Date(data.now))}
              </span>
              <h1>Olá, {name.split(' ')[0]}!</h1>
            </div>
            <div className="ev-options">
              {add({ kind: 'ticket' }, 'Abrir chamado')}
              <a className="button outline" href="#perguntas">
                <MessageCircleQuestion size={19} />
                Documentos
              </a>
            </div>
          </section>
          <section className="ev-metrics" aria-label="Resumo">
            <a href="#avisos">
              <Megaphone />
              <span>Avisos no mural</span>
              <strong>{notices.length}</strong>
            </a>
            <a href="#chamados">
              <Clock3 />
              <span>Chamados pendentes</span>
              <strong>{pending.length}</strong>
            </a>
            <a href="#empresas">
              <BriefcaseBusiness />
              <span>Contratos vigentes</span>
              <strong>{stats.count}</strong>
            </a>
          </section>
          <div className="ev-home">
            <section>
              <div className="ev-section">
                <h2>
                  <Megaphone />
                  Mural de avisos
                </h2>
                <a href="#avisos">
                  Ver mural <ArrowUpRight size={16} />
                </a>
              </div>
              {notices.length ? (
                notices.slice(0, 2).map((n) => (
                  <a href="#avisos" className="ev-note-link" key={n.id}>
                    {noteCard(n, true)}
                  </a>
                ))
              ) : (
                <Empty icon={Megaphone} title="Nenhum aviso publicado">
                  Os comunicados da gestão aparecerão aqui.
                </Empty>
              )}
            </section>
            <section>
              <div className="ev-section">
                <h2>
                  <Clock3 />
                  Chamados pendentes
                </h2>
                <a href="#chamados">
                  Ver todos <ArrowUpRight size={16} />
                </a>
              </div>
              {pending.length ? (
                <div className="ev-list">{pending.slice(0, 3).map(ticketRow)}</div>
              ) : (
                <Empty icon={ClipboardList} title="Tudo em dia">
                  Registre um problema para acompanhar a solução.
                </Empty>
              )}
            </section>
          </div>
          <section className="ev-links">
            {menu.slice(3, 7).map(([id, label, Icon], i) => (
              <a href={'#' + id} key={id}>
                <Icon size={23} />
                <b>{label}</b>
                <span>
                  {
                    [
                      stats.count + ' contratos vigentes',
                      'Quem representa você',
                      'Regulamento e regras',
                      'Serviços dos vizinhos',
                    ][i]
                  }
                </span>
              </a>
            ))}
          </section>
        </>
      );
    if (page === 'chamados') {
      const tabs = ['Pendentes', 'Em andamento', 'Resolvidos', 'Todos'],
        tab = filter || tabs[0];
      let current =
        tab === 'Pendentes'
          ? pending
          : tab === 'Todos'
            ? data.tickets
            : data.tickets.filter(
                (t) => t.status === (tab === 'Resolvidos' ? 'resolvido' : 'andamento'),
              );
      current = current.filter((t) =>
        norm([t.subject, t.category, t.location, protocol(t.id), t.author_name].join(' ')).includes(
          norm(query),
        ),
      );
      return (
        <>
          {head(
            manager ? 'Chamados do condomínio' : 'Meus chamados',
            'Relate uma falha, peça manutenção ou envie uma reclamação.',
            add({ kind: 'ticket' }, 'Abrir chamado'),
          )}
          <div className="ev-hint">
            <LockKeyhole size={17} />
            Cada chamado fica visível apenas para quem o abriu e para a gestão.
          </div>
          <div className="ev-toolbar">
            <Filters options={tabs} value={tab} set={setFilter} />
            <label className="ev-search">
              <Search size={18} />
              <input
                aria-label="Buscar chamado"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Assunto, local ou protocolo"
              />
            </label>
          </div>
          {current.length ? (
            <div className="ev-list">{current.map(ticketRow)}</div>
          ) : (
            <Empty icon={ClipboardList} title="Nenhum chamado nesta lista">
              Os protocolos ficam salvos mesmo depois da resolução.
            </Empty>
          )}
          <p className="ev-fine">
            O relógio conta dias, horas, minutos e segundos enquanto o chamado estiver pendente. Se for
            reaberto, volta a contar a partir do tempo acumulado.
          </p>
        </>
      );
    }
    if (page === 'avisos') {
      const tabs = ['Publicados', 'Anteriores'],
        tab = filter || tabs[0];
      const items =
        tab === tabs[0]
          ? notices
          : data.notices.filter((n) => n.kind === 'notice' && !isLive(n, data.today));
      return (
        <>
          {head(
            'Mural de avisos',
            'Comunicados da administração para todos os moradores.',
            manager && add({ kind: 'notice' }, 'Novo aviso'),
          )}
          {manager && <Filters options={tabs} value={tab} set={setFilter} />}
          {items.length ? (
            items.map((n) => noteCard(n))
          ) : (
            <Empty icon={Megaphone} title="Nenhum aviso nesta seção" />
          )}
        </>
      );
    }
    if (page === 'empresas') {
      const options = [
          'Todas',
          'Vigentes',
          'Futuras',
          'Encerradas',
          ...(manager ? ['Arquivadas'] : []),
        ],
        tab = filter || options[0];
      const companies = data.companies.filter((c) =>
        tab === 'Todas'
          ? !c.archived
          : contractStatus(c, data.today) ===
            (
              {
                Vigentes: 'Vigente',
                Futuras: 'Futuro',
                Encerradas: 'Encerrado',
                Arquivadas: 'Arquivado',
              } as Record<string, string>
            )[tab],
      );
      return (
        <>
          {head(
            'Empresas colaboradoras',
            'Prestadores contratados pelo condomínio e suas fichas técnicas.',
            manager && add({ kind: 'company' }, 'Cadastrar empresa'),
          )}
          <div className="ev-numbers">
            <div>
              <span>Contratos vigentes</span>
              <strong>{stats.count}</strong>
            </div>
            <div>
              <span>Funcionários no condomínio</span>
              <strong>{stats.employees}</strong>
            </div>
            <div>
              <span>Orçamento mensal vigente</span>
              <strong>{money(stats.cents)}</strong>
            </div>
          </div>
          <Filters options={options} value={tab} set={setFilter} />
          {companies.length ? (
            <div className="ev-grid">
              {companies.map((c) => {
                const status = contractStatus(c, data.today);
                return (
                  <article className="ev-company" key={c.id}>
                    <div className="ev-between">
                      <span className="ev-icon">
                        <BriefcaseBusiness />
                      </span>
                      <span className={'ev-badge ' + selectStatus(status)}>{status}</span>
                    </div>
                    <h2>{c.name}</h2>
                    <p>{c.service}</p>
                    <dl>
                      <div>
                        <dt>Vigência</dt>
                        <dd>
                          {formatDay(c.start_date)}{' '}
                          {c.end_date ? 'a ' + formatDay(c.end_date) : '· sem prazo final'}
                        </dd>
                      </div>
                      <div>
                        <dt>Funcionários</dt>
                        <dd>{c.employees}</dd>
                      </div>
                      <div>
                        <dt>Orçamento mensal</dt>
                        <dd>{money(c.monthly_cents)}</dd>
                      </div>
                    </dl>
                    <Documents
                      docs={data.documents.filter((d) => d.company_id === c.id)}
                      manager={manager}
                      saved={saved}
                      upload={c.archived ? undefined : () => setUpload(c)}
                      ask={
                        c.archived
                          ? undefined
                          : () => {
                              setCompanyFilter(c.id);
                              location.hash = 'perguntas';
                            }
                      }
                    />
                    {tools(c, 'company', { kind: 'company', item: c })}
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty icon={BriefcaseBusiness} title="Nenhuma empresa nesta lista">
              Só entram nos totais os contratos em vigor na data de hoje.
            </Empty>
          )}
        </>
      );
    }
    if (page === 'conselho') {
      const people = data.council.filter((c) => !!c.archived === (filter === 'Arquivo'));
      return (
        <>
          {head(
            'Conselho e administração',
            'Conheça os responsáveis pelo condomínio e seus canais de contato.',
            manager && add({ kind: 'person' }, 'Adicionar representante'),
          )}
          {manager && (
            <Filters
              options={['Representantes', 'Arquivo']}
              value={filter || 'Representantes'}
              set={setFilter}
            />
          )}
          {roles.map((role, i) => {
            const group = people.filter((p) => p.role === role);
            return (
              <section className="ev-group" key={role}>
                <h2>{['Administradora', 'Síndico', 'Subsíndico', 'Conselheiros'][i]}</h2>
                {group.length ? (
                  <div className="ev-grid">
                    {group.map((p) => (
                      <article key={p.id} className="ev-person">
                        <div className="ev-line">
                          <span className="ev-icon">
                            <UserRound size={22} />
                          </span>
                          <div>
                            <h3>{p.name}</h3>
                            <span>
                              {p.role}
                              {p.agency && ' · ' + p.agency}
                            </span>
                          </div>
                        </div>
                        {p.contact && (
                          <p>
                            {p.contact.includes('@') && !p.contact.includes(' ') ? (
                              <a href={'mailto:' + p.contact}>{p.contact}</a>
                            ) : /^[+()0-9 .-]{8,24}$/.test(p.contact) ? (
                              <a href={'tel:' + p.contact.replace(/[^+\d]/g, '')}>{p.contact}</a>
                            ) : (
                              p.contact
                            )}
                          </p>
                        )}
                        {(p.start_date || p.end_date) && (
                          <p className="ev-line">
                            <CalendarDays size={16} />{' '}
                            {p.start_date && 'Desde ' + formatDay(p.start_date)}{' '}
                            {p.end_date && 'até ' + formatDay(p.end_date)}
                            {p.end_date && p.end_date < data.today ? ' · mandato encerrado' : ''}
                          </p>
                        )}
                        {tools(p, 'person', { kind: 'person', item: p })}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="ev-sub">Nenhum representante nesta lista.</p>
                )}
              </section>
            );
          })}
        </>
      );
    }
    if (page === 'convivencia') {
      const rules = data.notices.filter(
        (n) => n.kind === 'rule' && !!n.archived === (filter === 'Arquivo'),
      );
      return (
        <>
          {head('Convivência', 'Consulte os documentos oficiais e as orientações do dia a dia.')}
          <div className="ev-reg">
            <h2>
              <BookOpen />
              Regulamento do condomínio
            </h2>
            <Documents
              regulations
              docs={data.documents.filter((d) => d.company_id === null)}
              manager={manager}
              saved={saved}
              upload={() => setUpload('rules')}
              ask={() => {
                setCompanyFilter(0);
                location.hash = 'perguntas';
              }}
            />
          </div>
          <div className="ev-section spaced">
            <h2>
              <HandHeart />
              Regras de boa convivência
            </h2>
            {manager && add({ kind: 'rule' }, 'Nova regra')}
          </div>
          {manager && (
            <Filters options={['Visíveis', 'Arquivo']} value={filter || 'Visíveis'} set={setFilter} />
          )}
          {rules.length ? (
            rules.map((n) => noteCard(n))
          ) : (
            <Empty icon={HandHeart} title="Nenhuma regra cadastrada nesta seção">
              A gestão pode publicar orientações sobre silêncio, animais e uso das áreas comuns.
            </Empty>
          )}
        </>
      );
    }
    if (page === 'perguntas') return <Questions data={data} initial={companyFilter} />;
    return null;
  }
  return (
    <>
      <header className="ev-header">
        <a className="brand" href="#inicio">
          <span className="logo">
            <Building2 size={26} />
          </span>
          <span>
            entre<span className="brand-light">vizinhos</span>
            <small>PORTAL DO MORADOR</small>
          </span>
        </a>
        <a className="ev-help-link" href="#ajuda" aria-current={page === 'ajuda' ? 'page' : undefined}>
          <MessageCircleQuestion size={17} /> Ajuda
        </a>
        <nav aria-label="Portal">
          {menu.map(([key, label, Icon]) => (
            <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
              <Icon size={18} />
              {label}
            </a>
          ))}
        </nav>
      </header>
      {page === 'indicacoes' ? (
        <Catalog />
      ) : (
        <main className="ev-main">
          {problem && page !== 'ajuda' && (
            <div className="error-box" role="alert">
              {problem}
              <button onClick={reload}>Tentar novamente</button>
            </div>
          )}
          {page === 'ajuda' ? (
            <Help />
          ) : data ? (
            rows()
          ) : (
            !problem && <p role="status">Carregando o portal…</p>
          )}
        </main>
      )}
      {page !== 'indicacoes' && (
        <footer className="ev-foot">
          <span>
            <ShieldCheck size={16} />
            Área dos moradores · Entre Vizinhos
          </span>
          <button onClick={reload}>
            <RefreshCw size={15} />
            Atualizar
          </button>
        </footer>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check size={18} />
          {toast}
        </div>
      )}
      {edit && (
        <EditForm
          edit={edit}
          close={() => setEdit(null)}
          today={data!.today}
          saved={async (message, id) => {
            await saved(message);
            if (id) setThread(id);
          }}
        />
      )}
      {thread && (
        <TicketThread
          id={thread}
          delta={delta}
          manager={manager}
          reload={reload}
          close={() => setThread(null)}
        />
      )}
      {upload && <Upload target={upload} close={() => setUpload(null)} saved={saved} />}
    </>
  );
}
