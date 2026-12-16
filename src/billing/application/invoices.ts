import { type Actor, isAdmin, recipientFor, validateInvoice } from '../domain/rules.ts';
export type Entry = { id: string; period: string; issued_at: string };
export type Upload = { recipient: string; period: string; pdf: ArrayBuffer };
// Porta de saída. O contrato não depende da API do banco nem de HTTP.
export interface InvoiceStore {
  list(recipient: string): Promise<Entry[]>;
  get(id: string, scope: string | null): Promise<{ period: string; pdf: Uint8Array } | null>;
  remove(id: string, recipient: string): Promise<boolean>;
  insert(record: Upload & Entry & { issued_by: string }): Promise<boolean>;
}
export function invoiceUseCases(store: InvoiceStore, newId: () => string, now: () => string) {
  return {
    async list(actor: Actor, recipient: string | null) {
      const scope = recipientFor(actor, recipient);
      return scope ? store.list(scope) : null;
    },
    get(actor: Actor, id: string) {
      return store.get(id, isAdmin(actor) ? null : actor.id);
    },
    async remove(actor: Actor, id: string, recipient: string) {
      return isAdmin(actor) && (await store.remove(id, recipient));
    },
    async issue(actor: Actor, input: Upload) {
      if (!isAdmin(actor)) return { error: 'forbidden' } as const;
      const error = validateInvoice(input.recipient, input.period, input.pdf);
      if (error) return { error };
      const id = newId();
      const ok = await store.insert({ ...input, id, issued_by: actor.id, issued_at: now() });
      return ok ? { id } : { error: 'conflict' as const };
    },
  };
}
