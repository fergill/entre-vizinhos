import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X, Timer, CircleCheck, type LucideIcon } from 'lucide-react';
import { clock, elapsed, type Ticket } from '../shared/condominio';
export async function api(path: string, body?: object) {
  const form = body instanceof FormData;
  const r = await fetch(path, {
    cache: 'no-store',
    credentials: 'same-origin',
    ...(body
      ? {
          method: 'POST',
          headers: form ? undefined : { 'Content-Type': 'application/json' },
          body: form ? body : JSON.stringify(body),
        }
      : {}),
  });
  if (r.status === 401) window.dispatchEvent(new Event('session-expired'));
  const d: any = await r.json().catch(() => ({ error: 'O serviço não respondeu. Tente novamente.' }));
  if (!r.ok || d.error) throw Error(d.error || 'Não foi possível concluir.');
  return d;
}
export function Dialog({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      d.close();
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.currentTarget === e.target) close();
      }}
    >
      <div className="modal ev-modal">
        <button className="close" disabled={busy} onClick={close} aria-label="Fechar">
          <X size={20} />
        </button>
        <h2 id="modal-heading">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="ev-empty">
      <span>
        <Icon size={28} />
      </span>
      <div>
        <h3>{title}</h3>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
export function StopWatch({ ticket, delta }: { ticket: Ticket; delta: number }) {
  const active = ticket.status !== 'resolvido';
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [active]);
  return (
    <span
      className={'ev-time ' + (active ? 'running' : '')}
      title={active ? 'Tempo total pendente' : 'Tempo até a resolução'}
    >
      {active ? <Timer size={17} /> : <CircleCheck size={17} />}
      {clock(elapsed(ticket, now + delta))}
    </span>
  );
}
export function Filters({
  options,
  value,
  set,
}: {
  options: string[];
  value: string;
  set: (s: string) => void;
}) {
  return (
    <div className="ev-filters">
      {options.map((o) => (
        <button type="button" key={o} aria-pressed={o === value} onClick={() => set(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}
