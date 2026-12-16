import Invoices from './Invoices';
import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Building2,
  KeyRound,
  LogOut,
  Users,
  Copy,
  Check,
  Download,
  ShieldCheck,
  X,
} from 'lucide-react';
import Portal from './Portal';
import './catalog.css';
import './access.css';
import './portal.css';
import './theme.css';
type User = { id: string; manager: boolean; name: string; role: 'admin' | 'resident' };
type Member = {
  id: string;
  manager: number;
  name: string;
  active: number;
  first_login_at: string | null;
  invite_expires_at: string | null;
  created_at: string;
};
async function api(path: string, data?: unknown) {
  const r = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...(data
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {}),
  });
  const b = (await r.json()) as any;
  if (r.status === 401 && path !== '/api/auth/login')
    window.dispatchEvent(new Event('session-expired'));
  if (!r.ok) throw new Error(b.error || 'Não foi possível concluir.');
  return b;
}
function Admin() {
  const [members, setMembers] = useState<Member[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(''),
    [invite, setInvite] = useState<{ code: string; name: string; expires_at: string } | null>(null),
    [copied, setCopied] = useState(false);
  const load = () =>
    api('/api/admin/members')
      .then((b) => setMembers(b.members))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const b = await api('/api/admin/invite', { name });
      setInvite(b);
      setCopied(false);
      setName('');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function action(m: Member, kind: 'revoke' | 'reset') {
    if (kind === 'revoke' && !window.confirm(`Revogar o acesso de ${m.name}?`)) return;
    if (
      kind === 'reset' &&
      !window.confirm(`Gerar um novo código para ${m.name}? O código anterior deixará de funcionar.`)
    )
      return;
    setBusy(true);
    setError('');
    try {
      const b = await api('/api/admin/' + kind, { id: m.id });
      if (kind === 'reset') {
        setInvite({ ...b, name: m.name });
        setCopied(false);
      }
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function manager(m: Member) {
    if (
      !confirm(
        m.manager
          ? 'Retirar o acesso de ' + m.name + ' à gestão?'
          : 'Dar a ' +
              m.name +
              ' acesso aos chamados de todos, aos contratos privados e à edição do mural, das empresas e do conselho?',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/manager', { id: m.id, manager: !m.manager });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(
        `Seu acesso ao Entre Vizinhos · Portal do condomínio\n${location.origin}\n\nCódigo pessoal: ${invite.code}\n\nUse pela primeira vez até ${new Date(invite.expires_at).toLocaleDateString('pt-BR')}. Guarde o código para entrar novamente. Não compartilhe com outras pessoas.`,
      );
      setCopied(true);
    } catch {
      setError('Não foi possível copiar. Selecione e copie o código abaixo.');
    }
  }
  return (
    <section className="admin-panel" aria-labelledby="admin-title">
      <div className="admin-heading">
        <div>
          <span className="eyebrow">SEU CONDOMÍNIO, SUA COMUNIDADE</span>
          <h2 id="admin-title">Gerenciar acessos</h2>
          <p>Crie um convite por pessoa. Para o síndico, use também “Dar acesso à gestão”.</p>
        </div>
        <a className="button export-button" href="/api/admin/export" download>
          <Download size={18} /> Baixar contatos e avaliações
        </a>
      </div>
      <form className="invite-form" onSubmit={create}>
        <label>
          Como identificar o morador
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={60}
            placeholder="Primeiro nome ou identificação que você reconheça"
          />
        </label>
        <button className="button primary" disabled={busy}>
          Criar convite
        </button>
      </form>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {invite && (
        <section className="invite-result">
          <button
            className="dismiss-invite"
            onClick={() => setInvite(null)}
            aria-label="Ocultar código de acesso"
          >
            <X size={18} />
          </button>
          <h3>Convite de {invite.name}</h3>
          <p>
            O primeiro acesso deve ser feito até{' '}
            {new Date(invite.expires_at).toLocaleDateString('pt-BR')}. Depois disso, o mesmo código
            serve para entrar novamente, até você revogar ou trocar o acesso.
          </p>
          <label>
            Código pessoal
            <textarea readOnly rows={2} value={invite.code} onFocus={(e) => e.target.select()} />
          </label>
          <button className="button primary" onClick={copy}>
            {copied ? <Check size={18} /> : <Copy size={18} />}{' '}
            {copied ? 'Convite copiado' : 'Copiar convite'}
          </button>
          <small>Copie agora: o código não fica disponível para consulta depois.</small>
        </section>
      )}
      <div className="member-list">
        <h3>
          {members.length} {members.length === 1 ? 'morador cadastrado' : 'moradores cadastrados'}
        </h3>
        {!members.length && <p>O primeiro convite começa a comunidade.</p>}
        {members.map((m) => (
          <article key={m.id}>
            <div>
              <strong>
                {m.name}
                {!!m.manager ? ' · Gestão' : ''}
              </strong>
              <span>
                {!m.active
                  ? 'Acesso revogado'
                  : m.first_login_at
                    ? 'Acesso ativo'
                    : m.invite_expires_at && m.invite_expires_at < new Date().toISOString()
                      ? 'Convite expirado'
                      : 'Aguardando primeiro acesso'}
              </span>
            </div>
            <div className="member-actions">
              {!!m.active && (
                <button disabled={busy} onClick={() => manager(m)}>
                  {m.manager ? 'Retirar da gestão' : 'Dar acesso à gestão'}
                </button>
              )}
              <button onClick={() => action(m, 'reset')} disabled={busy}>
                Novo código
              </button>
              {!!m.active && (
                <button onClick={() => action(m, 'revoke')} disabled={busy}>
                  Revogar
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [profile, setProfile] = useState(false),
    [admin, setAdmin] = useState(false);
  async function load() {
    setLoading(true);
    setError('');
    try {
      const d = await api('/api/session');
      setUser(d.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
    const expired = () => {
      setUser(null);
      setAdmin(false);
      setProfile(false);
      setError('Seu acesso expirou. Entre novamente com seu código.');
    };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('/api/auth/login', { code: code.trim() });
      setCode('');
      setUser(d.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    try {
      await api('/api/auth/logout', {});
      setUser(null);
      setAdmin(false);
      setProfile(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <main className="login-wrap">
        <div className="access-card">
          <Building2 size={40} />
          <h1>Entre Vizinhos</h1>
          <p>Preparando sua entrada…</p>
        </div>
      </main>
    );
  if (!user)
    return (
      <main className="login-wrap">
        <section className="access-card">
          <span className="access-logo">
            <Building2 size={32} />
          </span>
          <span className="eyebrow">PORTAL DO CONDOMÍNIO</span>
          <h1>
            Entre <em>Vizinhos</em>
          </h1>
          <p>Consulte avisos, acompanhe seus chamados e encontre os contatos do condomínio.</p>
          <form onSubmit={login}>
            <label htmlFor="access-code">Seu código de acesso</label>
            <div className="access-input">
              <KeyRound size={20} />
              <input
                id="access-code"
                type="password"
                autoComplete="current-password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                maxLength={100}
                placeholder="Cole aqui o código que recebeu"
              />
            </div>
            {error && (
              <p role="alert" className="error-box">
                {error}
              </p>
            )}
            <button className="button primary full" disabled={busy}>
              {busy ? 'Entrando…' : 'Entrar na comunidade'}
            </button>
          </form>
          <div className="access-help">
            <ShieldCheck size={20} />
            <p>
              Acesso exclusivo dos moradores.
              <br />
              Ainda não tem um código ou perdeu o seu? Peça um convite à administração deste site.
            </p>
          </div>
        </section>
      </main>
    );
  return (
    <>
      <div className="account-bar">
        <span>
          Olá, <b>{user.name}</b>
        </span>
        <div>
          <button
            onClick={() => {
              setAdmin(false);
              setProfile(!profile);
              window.scrollTo(0, 0);
            }}
          >
            {profile ? 'Voltar ao início' : user.role === 'admin' ? 'Faturas' : 'Meu perfil'}
          </button>
          {user.role === 'admin' && (
            <button
              onClick={() => {
                setProfile(false);
                setAdmin(!admin);
                window.scrollTo(0, 0);
              }}
            >
              <Users size={17} />
              {admin ? 'Voltar ao portal' : 'Gerenciar acessos'}
            </button>
          )}
          <button disabled={busy} onClick={logout}>
            <LogOut size={17} /> Sair
          </button>
        </div>
      </div>
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
      {profile ? (
        <Invoices name={user.name} admin={user.role === 'admin'} />
      ) : admin ? (
        <Admin />
      ) : (
        <Portal name={user.name} />
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
