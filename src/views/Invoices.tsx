import { useEffect, useState, type FormEvent } from 'react';
import { FileText } from 'lucide-react';
type Resident = { id: string; name: string; active: number; role: string };
type Invoice = { id: string; period: string };
async function read(path: string, options?: RequestInit) {
  const r = await fetch(path, options);
  if (r.status === 401) window.dispatchEvent(new Event('session-expired'));
  const data = (await r.json()) as { error?: string; members: Resident[]; invoices: Invoice[] };
  if (!r.ok) throw Error(data.error || 'Falha ao consultar as faturas.');
  return data;
}
export default function Invoices({ admin, name }: { admin: boolean; name: string }) {
  const [members, setMembers] = useState<Resident[]>([]),
    [recipient, select] = useState(''),
    [error, fail] = useState('');
  useEffect(() => {
    if (admin)
      read('/api/admin/members')
        .then((b) => setMembers(b.members.filter((m: Resident) => m.role === 'resident')))
        .catch((e) => fail(e.message));
  }, [admin]);
  const chosen = members.find((m) => m.id === recipient);
  return (
    <main className="admin-panel invoices">
      <small>
        {admin ? 'ADMINISTRAÇÃO' : 'MEU PERFIL'} · {name}
      </small>
      <h1>{admin ? 'Faturas por morador' : 'Minhas faturas'}</h1>
      <p>Estes PDFs ficam fora da busca coletiva e das consultas à IA.</p>
      {error && <p role="alert">{error}</p>}
      {admin && (
        <label>
          Morador
          <select aria-label="Morador" value={recipient} onChange={(e) => select(e.target.value)}>
            <option value="">Escolha o destinatário</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.id.slice(-8)}
                {m.active ? '' : ' (inativo)'}
              </option>
            ))}
          </select>
        </label>
      )}
      {(!admin || chosen) && <List key={recipient} member={chosen} />}
    </main>
  );
}
function List({ member }: { member?: Resident }) {
  const [rows, set] = useState<Invoice[]>(),
    [msg, notify] = useState(''),
    [busy, wait] = useState(false),
    [version, refresh] = useState(0);
  const path = '/api/faturas';
  useEffect(() => {
    let current = true;
    read(path + (member ? '?recipient=' + encodeURIComponent(member.id) : ''))
      .then((b) => {
        if (current) set(b.invoices);
      })
      .catch((e) => {
        if (current) notify(e.message);
      });
    return () => {
      current = false;
    };
  }, [member, version]);
  async function save(options: RequestInit, text: string) {
    wait(true);
    notify('');
    try {
      await read(path, { ...options, method: 'POST' });
      set(undefined);
      refresh((n) => n + 1);
      notify(text);
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!member) return;
    const form = e.currentTarget,
      data = new FormData(form);
    data.set('recipient', member.id);
    if (
      !confirm(
        'Enviar a fatura de ' +
          data.get('period') +
          ' para ' +
          member.name +
          ' (' +
          member.id.slice(-8) +
          ')?',
      )
    )
      return;
    if (await save({ body: data }, 'Fatura enviada.')) form.reset();
  }
  return (
    <>
      {member?.active === 1 && (
        <form onSubmit={upload}>
          <label>
            Competência
            <input type="month" name="period" required />
          </label>
          <label>
            Fatura em PDF (até 1 MiB)
            <input type="file" accept="application/pdf" name="pdf" required />
          </label>
          <button className="button" disabled={busy}>
            Enviar fatura
          </button>
        </form>
      )}
      <p role="status">{msg}</p>
      {!rows && !msg && <p>Carregando…</p>}
      {rows?.length === 0 && <p>Nenhuma fatura disponível.</p>}
      {rows?.map((row) => (
        <article key={row.id}>
          <a download href={path + '?id=' + row.id}>
            <FileText size={18} /> Baixar PDF · {row.period.split('-').reverse().join('/')}
          </a>
          {member && (
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    'Excluir definitivamente a fatura de ' + row.period + ' de ' + member.name + '?',
                  )
                )
                  void save(
                    {
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({ action: 'remove', recipient: member.id, id: row.id }),
                    },
                    'Fatura excluída.',
                  );
              }}
            >
              Excluir
            </button>
          )}
        </article>
      ))}
    </>
  );
}
