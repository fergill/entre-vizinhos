import { statuses, elapsed, type Ticket } from '../shared/condominio';
import { ensure } from '../shared/http';
export function transition(ticket: Ticket, requested: string | undefined, manager: boolean, now: Date) {
  const stamp = now.toISOString();
  const status = requested ?? ticket.status;
  ensure(typeof status === 'string' && Object.hasOwn(statuses, status), 400, 'Situação inválida.');
  // Residents can only reopen their own resolved issue, never mark it resolved.
  const reopen = ticket.status === 'resolvido' && status === 'aberto';
  ensure(
    manager || (status === ticket.status && ticket.status !== 'resolvido') || reopen,
    403,
    'Só a gestão pode fazer essa mudança.',
  );
  const stopping = status === 'resolvido';
  const accumulated = stopping ? elapsed(ticket, now.getTime()) : ticket.elapsed_ms;
  const since = stopping ? null : ticket.running_since || stamp;
  return { status, accumulated, since };
}
