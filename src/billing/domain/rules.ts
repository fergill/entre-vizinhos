export type Actor = { id: string; role: 'admin' | 'resident' };
export const maxBytes = 1024 * 1024;
export const isAdmin = (actor: Actor) => actor.role === 'admin';
export const recipientFor = (actor: Actor, requested: string | null) =>
  isAdmin(actor) ? requested : actor.id;
export function validateInvoice(recipient: string, period: string, pdf: ArrayBuffer) {
  if (!recipient.trim() || !/^20\d\d-(0[1-9]|1[0-2])$/.test(period)) return 'invalid-period';
  if (pdf.byteLength > maxBytes) return 'too-large';
  const decode = new TextDecoder();
  if (
    !decode.decode(pdf.slice(0, 8)).startsWith('%PDF-') ||
    !decode.decode(pdf.slice(-1024)).includes('%%EOF')
  )
    return 'invalid-pdf';
  return null;
}
