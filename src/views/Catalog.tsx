'use client';
import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  Building2,
  Search,
  Plus,
  Star,
  Phone,
  X,
  Plug,
  Wrench,
  PaintRoller,
  Sparkles,
  Hammer,
  Wind,
  HardHat,
  Shapes,
  Users,
  ShieldCheck,
  MessageCircle,
  Check,
} from 'lucide-react';

import { categories, Professional } from '../shared/catalog';
const iconFor = (c: string) =>
  c === 'Elétrica'
    ? Plug
    : c === 'Encanamento'
      ? Wrench
      : c === 'Pintura'
        ? PaintRoller
        : c === 'Limpeza'
          ? Sparkles
          : c === 'Ar-condicionado'
            ? Wind
            : c === 'Reformas'
              ? HardHat
              : c === 'Marcenaria'
                ? Hammer
                : Shapes;
const dateLabel = (s: string) => new Date(s + 'T12:00:00').toLocaleDateString('pt-BR');
const average = (p: Professional) =>
  p.reviews.length
    ? (p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length).toFixed(1).replace('.', ',')
    : null;
const phoneLabel = (raw: string) => {
  const s = raw.startsWith('55') && raw.length > 11 ? raw.slice(2) : raw;
  return s.length === 11
    ? `(${s.slice(0, 2)}) ${s.slice(2, 7)}-${s.slice(7)}`
    : s.length === 10
      ? `(${s.slice(0, 2)}) ${s.slice(2, 6)}-${s.slice(6)}`
      : s;
};
export default function Home() {
  const [pros, setPros] = useState<Professional[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState('Todas'),
    [sort, setSort] = useState('recent'),
    [evidenceFilter, setEvidenceFilter] = useState('all'),
    [modal, setModal] = useState<'add' | 'detail' | 'review' | null>(null),
    [selected, setSelected] = useState<Professional | null>(null),
    [rating, setRating] = useState(0),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState('');
  async function refresh() {
    try {
      const r = await fetch('/api/catalog');
      const d = (await r.json()) as { error?: string; professionals: Professional[] };
      if (r.status === 401) window.dispatchEvent(new Event('session-expired'));
      if (!r.ok) throw Error(d.error || 'Não foi possível concluir.');
      setPros(d.professionals);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!modal) return;
    const prev = document.activeElement as HTMLElement;
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(
      () => document.querySelector<HTMLElement>('dialog button, dialog input')?.focus(),
      20,
    );
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = '';
      prev?.focus();
    };
  }, [modal]);
  const items = useMemo(() => {
    const norm = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    return [...pros]
      .filter(
        (p) =>
          (category === 'Todas' || p.category === category) &&
          (evidenceFilter === 'all' ||
            (evidenceFilter === 'caution' && p.status === 'Com ressalvas') ||
            (evidenceFilter === 'experience' && p.history?.some((h) => h.kind === 'experiencia'))) &&
          norm(
            `${p.name} ${p.specialty} ${p.category} ${(p.history || []).map((h) => h.service).join(' ')}`,
          ).includes(norm(query)),
      )
      .sort((a, b) =>
        sort === 'rating'
          ? Number(average(b)?.replace(',', '.') || 0) - Number(average(a)?.replace(',', '.') || 0)
          : sort === 'name'
            ? a.name.localeCompare(b.name)
            : b.created_at.localeCompare(a.created_at),
      );
  }, [pros, query, category, sort, evidenceFilter]);
  const totalReviews = pros.reduce((s, p) => s + p.reviews.length, 0);
  function open(m: 'add' | 'detail' | 'review', p: Professional | null = null) {
    setModal(m);
    setSelected(p);
    setFormError('');
    setRating(0);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(f.entries());
    try {
      const r = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          kind: modal === 'add' ? 'professional' : 'review',
          professional_id: selected?.id,
          rating,
          contactConsent: f.has('contactConsent'),
          actualService: f.has('actualService'),
        }),
      });
      const d = (await r.json()) as { error?: string; professionals: Professional[] };
      if (r.status === 401) window.dispatchEvent(new Event('session-expired'));
      if (!r.ok) throw Error(d.error || 'Não foi possível concluir.');
      await refresh();
      setModal(null);
      setToast(
        modal === 'add' ? 'Indicação salva. Obrigado por compartilhar!' : 'Sua avaliação foi salva.',
      );
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="catalog-tools">
        <a href="#como-funciona">Como funciona</a>
        <button className="button primary small" onClick={() => open('add')}>
          <Plus size={18} /> Indicar profissional
        </button>
      </div>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <span /> A CONFIANÇA COMEÇA NA VIZINHANÇA
            </span>
            <h1>
              As melhores indicações
              <br />
              moram <em>aqui.</em>
            </h1>
            <p>
              Encontre os profissionais que os vizinhos compartilharam.
              <br className="desktop" /> Compartilhe sua experiência e ajude o próximo vizinho.
            </p>
            <div className="hero-search">
              <Search size={22} />
              <input
                aria-label="Buscar profissional ou serviço"
                placeholder="De que profissional você precisa?"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') location.hash = 'profissionais';
                }}
              />
              <a className="button primary" href="#profissionais">
                Buscar
              </a>
            </div>
            <div className="hero-proof">
              <div className="avatars">
                <span>F</span>
                <span>V</span>
                <span>+</span>
              </div>
              <span>
                De vizinho para vizinho.
                <br />
                <b>Experiências que ajudam a escolher.</b>
              </span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="sun" />
            <div className="building back">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="building front">
              <div className="roof" />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <div className="door" />
            </div>
            <div className="tree">
              <span />
              <i />
            </div>
            <div className="art-note note-top">
              <ShieldCheck size={22} />
              <span>
                Indicado por
                <br />
                <b>quem mora perto.</b>
              </span>
            </div>
            <div className="art-note note-bottom">
              <Star size={20} fill="currentColor" />
              <span>
                Um bom serviço
                <br />
                merece ser compartilhado.
              </span>
            </div>
            <div className="ground" />
          </div>
        </section>
        <section className="stats" aria-label="Resumo do catálogo">
          <div>
            <Users size={23} />
            <b>{pros.length}</b>
            <span>profissionais indicados</span>
          </div>
          <div>
            <Star size={23} />
            <b>{pros.reduce((n, p) => n + (p.history?.length || 0), 0) + totalReviews}</b>
            <span>relatos e avaliações</span>
          </div>
          <div>
            <Shapes size={23} />
            <b>{categories.filter((c) => pros.some((p) => p.category === c)).length}</b>
            <span>categorias para explorar</span>
          </div>
        </section>
        <section id="profissionais" className="catalog">
          <div className="section-heading">
            <div>
              <span className="eyebrow">SEU PRÓXIMO CONTATO DE CONFIANÇA</span>
              <h2>Quem você procura?</h2>
            </div>
            <span className="import-label">
              <MessageCircle size={17} /> WhatsApp e indicações dos moradores
            </span>
          </div>
          <div className="catalog-layout">
            <aside>
              <h3>Especialidades</h3>
              <button
                className={category === 'Todas' ? 'category active' : 'category'}
                onClick={() => setCategory('Todas')}
              >
                <Shapes size={19} /> Todas as categorias <span>{pros.length}</span>
              </button>
              {categories.map((c, i) => {
                const Icon = iconFor(c);
                return (
                  <button
                    key={c}
                    className={category === c ? 'category active' : 'category'}
                    onClick={() => setCategory(c)}
                  >
                    <Icon size={19} />
                    {c}
                    <span>{pros.filter((p) => p.category === c).length}</span>
                  </button>
                );
              })}
              <div className="aside-note">
                <MessageCircle size={23} />
                <b>Boa indicação não se perde no grupo.</b>
                <p>
                  Contatos e relatos do grupo, organizados por serviço. Os autores dos relatos ficam
                  anônimos.
                </p>
              </div>
            </aside>
            <div className="results">
              <div className="import-banner">
                <MessageCircle size={21} />
                <div>
                  <b>As indicações do grupo, agora organizadas.</b>
                  <p>
                    {pros.filter((p) => p.source).length} contatos importados e{' '}
                    {pros.reduce((n, p) => n + (p.history?.length || 0), 0)} relatos do grupo. As novas
                    indicações entram diretamente pelo portal.
                  </p>
                  <details>
                    <summary>Sobre os dados importados</summary>
                    <p>
                      Os relatos são opiniões dos moradores, sem verificação independente. Contato
                      compartilhado não significa serviço contratado. A data exibida é a da mensagem; o
                      serviço pode ter ocorrido em outro imóvel. Não transformamos elogios ou
                      reclamações em estrelas. Áudios, fotos, vídeos omitidos e mensagens apagadas não
                      foram analisados.
                    </p>
                  </details>
                </div>
              </div>
              <div className="evidence-filters" aria-label="Filtrar por tipo de relato">
                {[
                  ['all', 'Todos os contatos'],
                  ['experience', 'Com experiência relatada'],
                  ['caution', 'Com ressalvas'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={evidenceFilter === value ? 'active' : ''}
                    onClick={() => setEvidenceFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="results-top">
                <span>
                  {loading
                    ? 'Carregando…'
                    : `${items.length} ${items.length === 1 ? 'profissional encontrado' : 'profissionais encontrados'}`}
                </span>
                <label>
                  Ordenar por{' '}
                  <select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="recent">Mais recentes</option>
                    <option value="rating">Melhor avaliação</option>
                    <option value="name">Nome (A–Z)</option>
                  </select>
                </label>
              </div>
              {error && (
                <div role="alert" className="error-box">
                  {error}
                  <button className="text-button" onClick={refresh}>
                    Tentar novamente
                  </button>
                </div>
              )}
              <div className="cards">
                {items.map((p) => {
                  const Icon = iconFor(p.category);
                  return (
                    <article className="pro-card" key={p.id}>
                      <div className="card-top">
                        <span className="pro-icon">
                          <Icon size={27} />
                        </span>
                        <span className="tag">{p.category}</span>
                      </div>
                      <h3>{p.name}</h3>
                      <p className="specialty">{p.specialty}</p>
                      {p.source && (
                        <div
                          className={
                            p.status === 'Com ressalvas' ? 'history-badge caution' : 'history-badge'
                          }
                        >
                          {p.status || 'Contato compartilhado'}
                        </div>
                      )}
                      {p.history?.length ? (
                        <p className="history-preview">
                          {p.history.length}{' '}
                          {p.history.length === 1 ? 'trecho do grupo' : 'trechos do grupo'} · último em{' '}
                          {dateLabel(
                            [...p.history].sort((a, b) => b.date.localeCompare(a.date))[0].date,
                          )}
                        </p>
                      ) : null}
                      <div className="rating">
                        <Star size={17} fill={p.reviews.length ? 'currentColor' : 'none'} />
                        <b>{average(p) || 'Sem nota'}</b>
                        <span>
                          {p.reviews.length
                            ? `(${p.reviews.length} avaliação)`
                            : 'Sem estrelas atribuídas'}
                        </span>
                      </div>
                      <div className="card-footer">
                        <span>
                          {p.source ? 'Fonte: grupo do condomínio' : 'Indicado na comunidade'}
                        </span>
                        <button
                          aria-label={`Ver detalhes de ${p.name}`}
                          onClick={() => open('detail', p)}
                        >
                          Ver contato e relatos
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {!loading && !items.length && (
                <div className="empty">
                  <div className="empty-icon">
                    <Building2 size={38} />
                    <span>
                      <Plus size={16} />
                    </span>
                  </div>
                  <h3>
                    {query || category !== 'Todas' || evidenceFilter !== 'all'
                      ? 'Ainda não há indicações por aqui'
                      : 'Toda boa rede começa com uma indicação.'}
                  </h3>
                  <p>
                    {query || category !== 'Todas' || evidenceFilter !== 'all'
                      ? 'Tente outra busca ou compartilhe um profissional dessa categoria.'
                      : 'O catálogo está pronto para receber os profissionais do prédio. Indique alguém de confiança para começar.'}
                  </p>
                  <button className="button primary" onClick={() => open('add')}>
                    <Plus size={18} /> Fazer uma indicação
                  </button>
                  {(query || category !== 'Todas' || evidenceFilter !== 'all') && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setCategory('Todas');
                        setQuery('');
                        setEvidenceFilter('all');
                      }}
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
        <section id="como-funciona" className="how">
          <div>
            <span className="eyebrow">BOM PARA VOCÊ. MELHOR PARA TODO MUNDO.</span>
            <h2>
              Confiança que passa
              <br />
              de porta em porta.
            </h2>
            <p>
              Menos tempo procurando.
              <br />
              Mais segurança na hora de contratar.
            </p>
          </div>
          <div className="how-items">
            <article>
              <span>
                <Search size={22} />
              </span>
              <div>
                <h3>Encontre uma indicação</h3>
                <p>Busque por especialidade e conheça os profissionais indicados no condomínio.</p>
              </div>
            </article>
            <article>
              <span>
                <Phone size={22} />
              </span>
              <div>
                <h3>Converse e combine o serviço</h3>
                <p>
                  Consulte o contato profissional e combine orçamento, prazo e condições diretamente.
                </p>
              </div>
            </article>
            <article>
              <span>
                <Star size={22} />
              </span>
              <div>
                <h3>Conte como foi</h3>
                <p>
                  Depois do serviço, deixe sua nota e um relato sobre o trabalho realizado no prédio.
                </p>
              </div>
            </article>
          </div>
        </section>
        <section className="cta">
          <div>
            <h2>Conhece alguém que manda bem?</h2>
            <p>Sua indicação pode resolver o dia de um vizinho.</p>
          </div>
          <button className="button light" onClick={() => open('add')}>
            <Plus size={19} /> Compartilhar indicação
          </button>
        </section>
      </main>
      <footer>
        <span className="footer-brand">
          <Building2 size={22} /> entre<b>vizinhos</b>
        </span>
        <span>Feito para aproximar boas pessoas e bons profissionais.</span>
        <span>Entre Vizinhos · Acesso privado</span>
      </footer>
      {toast && (
        <div role="status" className="toast">
          <Check size={20} />
          {toast}
        </div>
      )}
      {modal && (
        <dialog
          open
          aria-modal="true"
          aria-labelledby="modal-title"
          onCancel={(e) => {
            e.preventDefault();
            setModal(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setModal(null);
            if (e.key === 'Tab') {
              const els = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>(
                  'button:not(:disabled),a,input,select,textarea',
                ),
              );
              const first = els[0],
                last = els[els.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last?.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }
          }}
        >
          <div className="modal">
            <button className="close" aria-label="Fechar" onClick={() => setModal(null)}>
              <X />
            </button>
            <span className="eyebrow">DE VIZINHO PARA VIZINHO</span>
            <h2 id="modal-title">
              {modal === 'add'
                ? 'Compartilhe um bom contato'
                : modal === 'review'
                  ? 'Como foi o serviço?'
                  : selected?.name}
            </h2>
            {modal === 'detail' && selected ? (
              <>
                <span className="tag">{selected.category}</span>
                <p>{selected.specialty}</p>
                <div className="detail-score">
                  <Star fill="currentColor" />
                  <b>{average(selected) || 'Sem nota numérica'}</b>
                  <span>{selected.reviews.length} avaliações no site</span>
                </div>
                {selected.phone && (
                  <a
                    className="button primary"
                    href={`tel:+${selected.phone.length <= 11 ? '55' : ''}${selected.phone}`}
                  >
                    <Phone size={18} />
                    {phoneLabel(selected.phone)}
                  </a>
                )}
                {selected.phone.length === 13 && (
                  <a
                    className="button whatsapp-contact"
                    href={`https://wa.me/${selected.phone}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={18} /> Conversar no WhatsApp
                  </a>
                )}
                {!selected.phone && <p>Telefone não localizado no histórico exportado.</p>}
                {selected.phones && selected.phones.length > 1 && (
                  <div className="extra-phones">
                    {selected.phones
                      .filter((phone) => phone !== selected.phone)
                      .map((phone) => (
                        <a key={phone} href={`tel:+${phone}`}>
                          {phoneLabel(phone)}
                        </a>
                      ))}
                  </div>
                )}
                {selected.url && (
                  <a
                    className="text-button external-link"
                    href={selected.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Site ou perfil profissional
                  </a>
                )}
                {selected.source && (
                  <section className="historical">
                    <h3>O que foi dito no grupo</h3>
                    <p className="history-explainer">
                      Relatos históricos sem nota. Data da mensagem, não do serviço. Os trechos podem se
                      referir a serviços em outros imóveis.
                    </p>
                    {!selected.history?.length && (
                      <p>
                        O contato foi compartilhado no grupo, mas não há avaliação textual atribuída com
                        segurança a este profissional.
                      </p>
                    )}
                    {[...(selected.history || [])]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((h) => (
                        <article
                          key={h.id}
                          className={h.kind === 'ressalva' ? 'history-entry caution' : 'history-entry'}
                        >
                          <div>
                            <span>
                              {h.kind === 'divulgacao'
                                ? 'Divulgação da profissional'
                                : h.kind === 'ressalva'
                                  ? 'Ressalva do morador'
                                  : h.kind === 'experiencia'
                                    ? 'Experiência relatada'
                                    : h.kind === 'orcamento'
                                      ? 'Orçamento'
                                      : h.kind === 'atualizacao'
                                        ? 'Atualização'
                                        : 'Indicação'}
                            </span>
                            <time dateTime={h.date}>{dateLabel(h.date)}</time>
                          </div>
                          <strong>{h.service}</strong>
                          <blockquote>{h.text}</blockquote>
                          <small>
                            {h.kind === 'divulgacao' ? 'Profissional' : 'Morador do grupo'} ·{' '}
                            {h.source_ref}
                          </small>
                        </article>
                      ))}
                    <p className="history-origin">
                      Fonte: {selected.source}. Contato citado em{' '}
                      {selected.first_mention && dateLabel(selected.first_mention)}
                      {selected.last_mention !== selected.first_mention && selected.last_mention
                        ? ` a ${dateLabel(selected.last_mention)}`
                        : ''}
                      .
                    </p>
                  </section>
                )}
                <h3 className="review-heading">Avaliações feitas no site</h3>
                {!selected.reviews.length && (
                  <p>Ainda não há relatos. Contratou esse profissional? Compartilhe sua experiência.</p>
                )}
                {selected.reviews.map((r) => (
                  <article className="review" key={r.id}>
                    <div>
                      <b>{r.author}</b>
                      <span>
                        {'★'.repeat(r.rating)}
                        {'☆'.repeat(5 - r.rating)}
                      </span>
                    </div>
                    <strong>{r.service}</strong>
                    <small>
                      Serviço em {new Date(r.service_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                    </small>
                    <p>{r.comment}</p>
                  </article>
                ))}
                <button className="button primary" onClick={() => open('review', selected)}>
                  <Star size={18} /> Avaliar serviço
                </button>
              </>
            ) : (
              <form onSubmit={submit}>
                {modal === 'add' ? (
                  <>
                    <p>
                      Indique um profissional que você conhece. Depois, conte como foi o serviço no
                      perfil dele.
                    </p>
                    <label>
                      Nome do profissional ou empresa
                      <input name="name" required maxLength={100} placeholder="Como ele é conhecido?" />
                    </label>
                    <div className="form-grid">
                      <label>
                        Categoria
                        <select name="category" required defaultValue="">
                          <option value="" disabled>
                            Selecione
                          </option>
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Telefone profissional
                        <input
                          name="phone"
                          required
                          type="tel"
                          maxLength={30}
                          placeholder="(11) 99999-9999"
                        />
                      </label>
                    </div>
                    <label>
                      O que ele faz?
                      <input
                        name="specialty"
                        required
                        maxLength={180}
                        placeholder="Ex.: pequenos reparos e instalações elétricas"
                      />
                    </label>
                    <label className="checkbox">
                      <input name="contactConsent" type="checkbox" required />
                      Tenho autorização para compartilhar este contato profissional com os moradores.
                    </label>
                  </>
                ) : (
                  <>
                    <p>
                      Conte sua experiência com <b>{selected?.name}</b>. Sua avaliação anterior será
                      atualizada se você já tiver avaliado este profissional.
                    </p>
                    <fieldset>
                      <legend>Sua nota</legend>
                      <div className="stars">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            type="button"
                            key={n}
                            aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
                            aria-pressed={rating === n}
                            onClick={() => setRating(n)}
                          >
                            <Star size={30} fill={n <= rating ? 'currentColor' : 'none'} />
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <div className="form-grid">
                      <label>
                        Como quer aparecer?
                        <input
                          name="author"
                          maxLength={50}
                          placeholder="Seu primeiro nome (opcional)"
                        />
                      </label>
                      <label>
                        Data do serviço
                        <input
                          name="service_date"
                          type="date"
                          required
                          max={new Date().toISOString().slice(0, 10)}
                        />
                      </label>
                    </div>
                    <label>
                      Serviço realizado
                      <input
                        name="service"
                        required
                        maxLength={140}
                        placeholder="Ex.: conserto de vazamento na cozinha"
                      />
                    </label>
                    <label>
                      Conte como foi
                      <textarea
                        name="comment"
                        required
                        minLength={10}
                        maxLength={1200}
                        rows={4}
                        placeholder="Qualidade do serviço, pontualidade, organização…"
                      />
                    </label>
                    <label className="checkbox">
                      <input name="actualService" type="checkbox" required />
                      Contratei este serviço no condomínio e este relato é da minha experiência.
                    </label>
                  </>
                )}
                {formError && (
                  <p className="error-box" role="alert">
                    {formError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={saving || (modal === 'review' && !rating)}
                  className="button primary full"
                >
                  {saving ? 'Salvando…' : modal === 'add' ? 'Salvar indicação' : 'Publicar avaliação'}
                </button>
                <small className="form-footnote">
                  Compartilhe apenas informações sobre o serviço. Evite dados pessoais de outros
                  moradores.
                </small>
              </form>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
