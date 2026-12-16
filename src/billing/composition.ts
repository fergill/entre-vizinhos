import { invoiceUseCases } from './application/invoices.ts';
import { d1Invoices } from './adapters/d1.ts';
import { handleInvoices } from '../controllers/invoices';
import type { Env, Member } from '../services/session';
export function invoices(request: Request, env: Env, user: Member) {
  const service = invoiceUseCases(
    d1Invoices(env.DB),
    () => crypto.randomUUID(),
    () => new Date().toISOString(),
  );
  return handleInvoices(request, service, user);
}
