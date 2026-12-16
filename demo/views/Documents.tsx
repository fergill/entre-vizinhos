import { useState, type FormEvent } from 'react';
import {
  LockKeyhole,
  FileText,
  Download,
  Users,
  Trash2,
  Paperclip,
  MessageCircleQuestion,
  BookOpen,
  Search,
  MessageSquareText,
} from 'lucide-react';
import {
  fileURL,
  formatDay,
  type ContractFile,
  type Answer,
  type PortalData,
  type Company,
} from '../../src/shared/condominio';
import { api, Dialog, Empty } from '../../src/views/shared';
import { readPDF } from '../../src/views/pdf-reader';

type Save = (message: string) => Promise<void>;
export function Documents({
  docs,
  manager,
  saved,
  upload,
  ask,
  regulations = false,
}: {
  docs: ContractFile[];
  manager: boolean;
  saved: Save;
  upload?: () => void;
  ask?: () => void;
  regulations?: boolean;
}) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function change(d: ContractFile, action: 'share' | 'remove') {
    if (
      !confirm(
        action === 'remove'
          ? 'Excluir o arquivo e retirar suas páginas da busca? Esta ação não pode ser desfeita.'
          : d.shared
            ? 'Restringir o documento e as consultas à gestão? Cópias já baixadas continuarão com seus destinatários.'
            : 'Liberar o PDF completo e as consultas sobre ele a todos os moradores? Confira se não há dados pessoais, assinaturas ou informações confidenciais.',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api('/api/contratos', { action, id: d.id, shared: !d.shared });
      await saved(action === 'remove' ? 'Arquivo excluído.' : 'Permissão atualizada.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ev-docs">
      {!docs.length && (
        <p>{regulations ? 'Nenhum regulamento disponível.' : 'Nenhum PDF disponível.'}</p>
      )}
      {docs.map((d) => (
        <div className="ev-doc" key={d.id}>
          <a href={fileURL(d.id)} download>
            <FileText size={19} />
            <span>{d.title}</span>
            <Download size={17} />
          </a>
          <div className="ev-line">
            {d.pages} pág.{' '}
            {manager &&
              (d.shared ? (
                <>
                  <Users size={14} />
                  Moradores
                </>
              ) : (
                <>
                  <LockKeyhole size={14} />
                  Só gestão
                </>
              ))}
            {!!d.scanned && ' · Texto reconhecido por imagem'}
            {!!d.missing && ' · ' + d.missing + ' pág. sem texto'}
          </div>
          {manager && (
            <div className="ev-actions">
              <button onClick={() => change(d, 'share')} disabled={busy}>
                {d.shared ? 'Restringir à gestão' : 'Liberar para moradores'}
              </button>
              <button onClick={() => change(d, 'remove')} disabled={busy}>
                <Trash2 size={15} />
                Excluir PDF
              </button>
            </div>
          )}
        </div>
      ))}
      <div className="ev-options">
        {manager && upload && (
          <button className="button outline" onClick={upload}>
            <Paperclip size={17} />
            {regulations ? 'Anexar regulamento' : 'Anexar contrato'}
          </button>
        )}
        {!!docs.length && ask && (
          <button className="button outline" onClick={ask}>
            <MessageCircleQuestion size={17} />
            Perguntar à IA
          </button>
        )}
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
export function Upload({
  target,
  close,
  saved,
}: {
  target: Company | 'rules';
  close: () => void;
  saved: Save;
}) {
  const [error, setError] = useState(''),
    [progress, setProgress] = useState('');
  const selected = target === 'rules' ? 'Regulamento do condomínio' : target.name;
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError('');
    try {
      const { pages, scanned } = await readPDF(f.get('file') as File, setProgress);
      f.set('pages', JSON.stringify(pages));
      f.set('company', target === 'rules' ? 'regulamento' : String(target.id));
      f.set('scanned', scanned ? 'yes' : 'no');
      setProgress('Enviando e indexando…');
      const r = await api('/api/contratos', f);
      await saved(
        r.missing
          ? 'PDF anexado. ' + r.missing + ' página(s) sem texto legível.'
          : 'PDF anexado e disponível para consulta.',
      );
    } catch (e) {
      setError((e as Error).message);
      setProgress('');
    }
  }
  return (
    <Dialog
      title={target === 'rules' ? 'Anexar regulamento' : 'Anexar contrato'}
      close={close}
      busy={!!progress}
    >
      <p>{selected}</p>
      <form onSubmit={send}>
        <label>
          Nome do documento
          <input
            required
            name="title"
            minLength={2}
            maxLength={100}
            placeholder={
              target === 'rules' ? 'Regimento interno aprovado' : 'Contrato de prestação de serviços'
            }
          />
        </label>
        <label>
          Arquivo PDF
          <input required name="file" type="file" accept=".pdf,application/pdf" />
        </label>
        <small>
          Até 10 MB e 150 páginas. A leitura de páginas digitalizadas pode levar alguns minutos. Confira
          o original antes de tomar decisões.
        </small>
        <label className="checkbox">
          <input type="checkbox" name="shared" value="yes" />
          Revisei o documento e quero liberar o PDF e as consultas aos moradores. Se deixar desmarcado,
          somente a gestão terá acesso.
        </label>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="button primary full" disabled={!!progress}>
          {progress || 'Salvar documento'}
        </button>
      </form>
    </Dialog>
  );
}
export function Questions({ data, initial }: { data: PortalData; initial: number | null }) {
  const valid = new Set(data.companies.filter((c) => !c.archived).map((c) => c.id));
  const docs = data.documents.filter((d) => d.company_id === null || valid.has(d.company_id));
  const [scope, setScope] = useState(
      initial === null ? 'all' : initial === 0 ? 'regulamento' : String(initial),
    ),
    [doc, setDoc] = useState(''),
    [question, setQuestion] = useState(''),
    [useAI, setAI] = useState(data.ai);
  const [answer, setAnswer] = useState<Answer>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const selected = docs.filter(
    (d) =>
      scope === 'all' ||
      (scope === 'regulamento' ? d.company_id === null : d.company_id === Number(scope)),
  );
  const options = data.companies.filter((c) => docs.some((d) => d.company_id === c.id));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setAnswer(undefined);
    try {
      setAnswer(
        await api('/api/contratos', {
          action: 'ask',
          ai: useAI,
          question,
          company: Number(scope) || null,
          rules: scope === 'regulamento',
          doc: doc || null,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const info = {
    ai: 'Resposta da IA',
    empty: 'Não encontrei trechos suficientes nos documentos disponíveis. Tente outras palavras.',
    offline: 'IA indisponível. Veja os trechos encontrados.',
    unsupported: 'A IA não confirmou uma resposta com citação. Confira os trechos abaixo.',
    search: 'Trechos encontrados',
    quota: 'Limite diário de IA atingido. Veja os trechos encontrados.',
  };
  return (
    <section className="ev-qa">
      <div className="ev-title">
        <div>
          <h1>Consultar documentos</h1>
          <p>
            Experimente perguntar “Qual o horário de silêncio?” ou “Qual o prazo de rescisão?”. A
            demonstração pesquisa exemplos, sem usar IA real.
          </p>
        </div>
      </div>
      {!docs.length ? (
        <Empty icon={BookOpen} title="Ainda não há PDFs disponíveis">
          {data.manager ? (
            <>
              Anexe um PDF em <a href="#empresas">Empresas</a> ou <a href="#convivencia">Convivência</a>{' '}
              para começar.
            </>
          ) : (
            'A gestão precisa disponibilizar os documentos para consulta.'
          )}
        </Empty>
      ) : (
        <>
          <form className="ev-question" onSubmit={submit}>
            <div className="form-grid">
              <label>
                Pesquisar em
                <select
                  disabled={busy}
                  value={scope}
                  onChange={(e) => {
                    setScope(e.target.value);
                    setDoc('');
                    setAnswer(undefined);
                  }}
                >
                  <option value="all">Todos os documentos disponíveis</option>
                  {docs.some((d) => d.company_id === null) && (
                    <option value="regulamento">Regulamento do condomínio</option>
                  )}
                  {options.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {formatDay(c.start_date)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Documento
                <select
                  value={doc}
                  disabled={busy}
                  onChange={(e) => {
                    setDoc(e.target.value);
                    setAnswer(undefined);
                  }}
                >
                  <option value="">Todos os PDFs desta seleção</option>
                  {selected.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Sua pergunta
              <textarea
                required
                minLength={3}
                maxLength={350}
                disabled={busy}
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  setAnswer(undefined);
                }}
                placeholder="Qual é o prazo de aviso prévio para rescindir o contrato?"
                rows={3}
              />
            </label>
            <div className="ev-between">
              {data.ai ? (
                <label className="ev-check">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={useAI}
                    onChange={(e) => {
                      setAI(e.target.checked);
                      setAnswer(undefined);
                    }}
                  />
                  Resumir com IA
                </label>
              ) : (
                <small>Pesquisa nos exemplos</small>
              )}
              <button className="button primary" disabled={busy || !selected.length}>
                {useAI ? <MessageCircleQuestion size={19} /> : <Search size={19} />}
                {busy ? 'Consultando…' : useAI ? 'Perguntar à IA' : 'Buscar trechos'}
              </button>
            </div>
            {useAI && (
              <small>
                Ao perguntar, a Cloudflare Workers AI processa a pergunta e os trechos selecionados.
                Evite dados pessoais. O portal não salva o histórico de perguntas.
              </small>
            )}
          </form>
          {error && (
            <div role="alert" className="error-box">
              {error}
            </div>
          )}
          {answer && (
            <section aria-live="polite" className="ev-answer">
              <h2>{info[answer.mode]}</h2>
              {answer.summary && <p>{answer.summary}</p>}
              {answer.partial && <p>Há páginas sem texto legível nesta seleção.</p>}
              {answer.sources.map((s, i) => (
                <div key={i}>
                  <a href={fileURL(s.document)} download>
                    <FileText size={17} />
                    {s.company} · {s.title} · pág. {s.page}
                    <Download size={16} />
                  </a>
                  <blockquote>{s.text}</blockquote>
                </div>
              ))}
              {!!answer.sources.length && (
                <small>
                  A busca pode omitir cláusulas. Confira os prazos, valores e eventuais aditivos no
                  documento original.
                </small>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
