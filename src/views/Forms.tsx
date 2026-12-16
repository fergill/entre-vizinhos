import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole, MessageCircle } from 'lucide-react';
import {
  statuses,
  roles,
  categories,
  formatStamp,
  protocol,
  type Company,
  type Notice,
  type Person,
  type Ticket,
  type Message,
} from '../shared/condominio';
import { api, Dialog, StopWatch } from './shared';
export type Edit =
  | { kind: 'ticket'; item?: undefined }
  | { kind: 'notice' | 'rule'; item?: Notice }
  | { kind: 'company'; item?: Company }
  | { kind: 'person'; item?: Person };
type Options = {
  edit: Edit;
  close: () => void;
  today: string;
  saved: (msg: string, id?: number) => Promise<void>;
};
export function EditForm({ edit, close, today, saved }: Options) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const kind = edit.kind,
    item = edit.item;
  const company = edit.kind === 'company' ? edit.item : undefined;
  const person = edit.kind === 'person' ? edit.item : undefined;
  const note = edit.kind === 'notice' || edit.kind === 'rule' ? edit.item : undefined;
  const title = {
    ticket: 'Abrir chamado',
    notice: item ? 'Editar aviso' : 'Novo aviso',
    rule: item ? 'Editar regra' : 'Nova regra de convivência',
    company: item ? 'Editar empresa' : 'Cadastrar empresa',
    person: item ? 'Editar representante' : 'Adicionar representante',
  }[kind];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const action = {
        ticket: 'createTicket',
        company: 'saveCompany',
        notice: 'saveNotice',
        rule: 'saveNotice',
        person: 'savePerson',
      }[kind];
      const r = await api('/api/condominio', {
        ...Object.fromEntries(f),
        action,
        kind,
        pinned: f.has('pinned'),
        id: item?.id,
        revision: item?.revision,
      });
      await saved(
        kind === 'ticket' ? 'Chamado ' + protocol(r.id) + ' registrado.' : 'Alterações salvas.',
        kind === 'ticket' ? r.id : undefined,
      );
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog title={title} close={close} busy={busy}>
      <form onSubmit={submit}>
        {kind === 'ticket' ? (
          <>
            <div className="ev-hint">
              <LockKeyhole size={17} />
              Conversa privada com a gestão. Se for urgente, avise também a portaria.
            </div>
            <label>
              Categoria
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Assunto
              <input
                name="subject"
                required
                minLength={3}
                maxLength={110}
                placeholder="Luz da garagem queimada"
              />
            </label>
            <label>
              Local
              <input
                name="location"
                required
                maxLength={100}
                placeholder="Garagem, perto do elevador"
              />
            </label>
            <label>
              Descrição
              <textarea
                name="description"
                rows={4}
                required
                minLength={5}
                maxLength={2000}
                placeholder="O que aconteceu e desde quando?"
              />
            </label>
          </>
        ) : kind === 'notice' || kind === 'rule' ? (
          <>
            <label>
              Título
              <input name="title" defaultValue={note?.title} required minLength={3} maxLength={120} />
            </label>
            <label>
              {kind === 'rule' ? 'Orientação' : 'Comunicado'}
              <textarea
                name="body"
                rows={6}
                defaultValue={note?.body}
                required
                minLength={3}
                maxLength={4000}
              />
            </label>
            {kind === 'notice' && (
              <label>
                Mostrar até (opcional)
                <input name="expires" type="date" min={today} defaultValue={note?.expires || ''} />
              </label>
            )}
            <label className="checkbox">
              <input type="checkbox" name="pinned" defaultChecked={!!note?.pinned} />
              Fixar no topo
            </label>
            <small>
              {item && item.archived
                ? 'O registro ficará arquivado até ser restaurado.'
                : 'Visível para todos os moradores com acesso.'}
            </small>
          </>
        ) : kind === 'company' ? (
          <>
            <label>
              Empresa
              <input name="name" required defaultValue={company?.name} minLength={2} maxLength={120} />
            </label>
            <label>
              Serviço contratado
              <input
                name="service"
                required
                defaultValue={company?.service}
                minLength={2}
                maxLength={160}
                placeholder="Limpeza das áreas comuns"
              />
            </label>
            <div className="form-grid">
              <label>
                Início do contrato
                <input type="date" name="start_date" required defaultValue={company?.start_date} />
              </label>
              <label>
                Fim (se houver)
                <input type="date" name="end_date" defaultValue={company?.end_date || ''} />
              </label>
            </div>
            <div className="form-grid">
              <label>
                Funcionários no prédio
                <input
                  name="employees"
                  required
                  type="number"
                  step={1}
                  min={0}
                  max={999999}
                  defaultValue={company?.employees}
                />
              </label>
              <label>
                Orçamento mensal (R$)
                <input
                  name="monthly"
                  required
                  inputMode="decimal"
                  maxLength={30}
                  placeholder="0,00"
                  defaultValue={
                    company ? (company.monthly_cents / 100).toFixed(2).replace('.', ',') : ''
                  }
                />
              </label>
            </div>
            <small>
              Os moradores poderão consultar a ficha. Depois de salvar, anexe o contrato e escolha quem
              poderá ver o PDF.
            </small>
          </>
        ) : (
          <>
            <label>
              Nome
              <input name="name" required minLength={2} maxLength={90} defaultValue={person?.name} />
            </label>
            <label>
              Função
              <select name="role" defaultValue={person?.role}>
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Administradora (opcional)
              <input name="agency" defaultValue={person?.agency} maxLength={100} />
            </label>
            <label>
              Contato institucional (opcional)
              <input
                name="contact"
                defaultValue={person?.contact}
                maxLength={120}
                placeholder="E-mail ou telefone autorizado"
              />
            </label>
            <div className="form-grid">
              <label>
                Início do mandato
                <input type="date" name="start_date" defaultValue={person?.start_date || ''} />
              </label>
              <label>
                Fim do mandato
                <input type="date" name="end_date" defaultValue={person?.end_date || ''} />
              </label>
            </div>
            <small>As datas são opcionais. Esta ficha não altera as permissões de acesso.</small>
          </>
        )}
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="button primary full" disabled={busy}>
          {busy
            ? 'Salvando…'
            : kind === 'ticket'
              ? 'Registrar chamado'
              : item
                ? 'Salvar alterações'
                : kind === 'notice'
                  ? 'Publicar aviso'
                  : kind === 'rule'
                    ? 'Publicar regra'
                    : 'Salvar ficha'}
        </button>
      </form>
    </Dialog>
  );
}
type Thread = { ticket: Ticket; messages: Message[] };
export function TicketThread({
  id,
  close,
  manager,
  delta,
  reload,
}: {
  id: number;
  close: () => void;
  manager: boolean;
  delta: number;
  reload: () => Promise<void>;
}) {
  const [entry, setEntry] = useState<Thread>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [text, setText] = useState('');
  const t = entry?.ticket,
    solved = t?.status === 'resolvido';
  async function load() {
    try {
      setEntry(await api('/api/condominio?ticket=' + id));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
    const i = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => clearInterval(i);
  }, [id]);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!t) return;
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      await api('/api/condominio', {
        action: 'reply',
        id,
        revision: t.revision,
        message: text,
        status: manager ? f.get('status') : solved ? 'aberto' : t.status,
      });
      setText('');
      await Promise.all([load(), reload()]);
    } catch (e) {
      setError((e as Error).message);
      await load();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={'Chamado ' + protocol(id)} close={close} busy={busy}>
      {entry && t ? (
        <>
          <div className="ev-between">
            <span className="ev-badge green">{statuses[t.status]}</span>
            <StopWatch ticket={t} delta={delta} />
          </div>
          <div className="ev-talk">
            <h3>{t.subject}</h3>
            <span>
              {t.category} · {t.location}
            </span>
            <div>
              <small>
                {t.mine ? 'Você' : t.author_name} · {formatStamp(t.created_at)}
              </small>
              <p>{t.description}</p>
            </div>
            {entry.messages.map((m) => (
              <div key={m.id} className={m.by_management ? 'reply' : ''}>
                <small>
                  {m.by_management ? 'Gestão' : t.mine ? 'Você' : t.author_name} ·{' '}
                  {formatStamp(m.created_at)} · {statuses[m.status]}
                </small>
                <p>{m.message}</p>
              </div>
            ))}
          </div>
          <form onSubmit={send}>
            {manager && (
              <label>
                Situação
                <select name="status" key={t.revision} defaultValue={t.status}>
                  {Object.entries(statuses).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {manager
                ? 'Resposta da gestão'
                : solved
                  ? 'Por que o problema continua?'
                  : 'Complementar o chamado'}
              <textarea
                rows={3}
                required
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            <button className="button full primary" disabled={busy}>
              <MessageCircle size={18} />
              {busy
                ? 'Salvando…'
                : manager
                  ? 'Salvar resposta e situação'
                  : solved
                    ? 'Reabrir chamado'
                    : 'Enviar mensagem'}
            </button>
          </form>
        </>
      ) : error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : (
        <p>Carregando…</p>
      )}
    </Dialog>
  );
}
