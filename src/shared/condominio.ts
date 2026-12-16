export const categories = [
  'Manutenção',
  'Reclamação',
  'Limpeza',
  'Segurança',
  'Convivência',
  'Outro',
] as const;
export const statuses = {
  aberto: 'Aberto',
  andamento: 'Em andamento',
  resolvido: 'Resolvido',
} as const;
export type Status = keyof typeof statuses;
export type Ticket = {
  id: number;
  mine: number;
  author_name: string;
  subject: string;
  category: string;
  location: string;
  description: string;
  status: Status;
  elapsed_ms: number;
  running_since: string | null;
  created_at: string;
  updated_at: string;
  revision: number;
};
export type Message = {
  id: number;
  by_management: number;
  status: Status;
  message: string;
  created_at: string;
};
export type Notice = {
  id: number;
  kind: 'notice' | 'rule';
  title: string;
  body: string;
  pinned: number;
  expires: string | null;
  archived: number;
  created_at: string;
  updated_at: string;
  revision: number;
};
export type Company = {
  id: number;
  name: string;
  service: string;
  start_date: string;
  end_date: string | null;
  employees: number;
  monthly_cents: number;
  archived: number;
  revision: number;
};
export type PortalData = {
  owner: boolean;
  manager: boolean;
  now: string;
  ai: boolean;
  tickets: Ticket[];
  notices: Notice[];
  council: Person[];
  companies: Company[];
  documents: ContractFile[];
  today: string;
};
export const dayInSP = (date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
export function formatDay(date: string) {
  return date.split('-').reverse().join('/');
}
export const formatStamp = (stamp: string) =>
  new Date(stamp).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  });
export const money = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const protocol = (id: number) => '#' + String(id).padStart(4, '0');
export function parseMoney(input: string) {
  const clean = input.trim().replace(/^R\$\s*/i, '');
  // Comma decimals, Brazilian grouping or ungrouped decimals from mobile keyboards.
  if (!/^(?:(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?|\d+\.\d{1,2})$/.test(clean)) return null;
  const normalized = /^\d+\.\d{1,2}$/.test(clean) ? clean : clean.replace(/\./g, '').replace(',', '.');
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 99999999999 ? cents : null;
}
export function contractStatus(c: Company, today: string) {
  if (c.archived) return 'Arquivado';
  if (c.start_date > today) return 'Futuro';
  if (c.end_date && c.end_date < today) return 'Encerrado';
  return 'Vigente';
}
export const isLive = (n: Notice, today: string) => !n.archived && (!n.expires || n.expires >= today);
export function totals(companies: Company[], today: string) {
  const active = companies.filter((c) => contractStatus(c, today) === 'Vigente');
  return {
    count: active.length,
    employees: active.reduce((a, c) => a + c.employees, 0),
    cents: active.reduce((a, c) => a + c.monthly_cents, 0),
  };
}

export type ContractFile = {
  id: string;
  company_id: number | null;
  title: string;
  pages: number;
  size_bytes: number;
  scanned: number;
  missing: number;
  shared: number;
  created_at: string;
};
export type Passage = { company: string; title: string; document: string; page: number; text: string };
export type Answer = {
  sources: Passage[];
  partial: boolean;
  summary: string;
  mode: 'ai' | 'quota' | 'search' | 'offline' | 'empty' | 'unsupported';
};
export const maxPDF = 10 * 1024 * 1024;
export const maxPages = 150;
export const maxChars = 400000;
export const fileURL = (id: string) => '/api/contratos?file=' + encodeURIComponent(id);

export function elapsed(ticket: Pick<Ticket, 'running_since' | 'elapsed_ms'>, now: number) {
  return (
    ticket.elapsed_ms + (ticket.running_since ? Math.max(0, now - Date.parse(ticket.running_since)) : 0)
  );
}
export function clock(ms: number) {
  const n = Math.floor(ms / 1000);
  const two = (v: number) => String(v).padStart(2, '0');
  return (
    (n >= 86400 ? Math.floor(n / 86400) + 'd ' : '') +
    [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60].map(two).join(':')
  );
}

export const roles = [
  'Representante da administradora',
  'Síndico',
  'Subsíndico',
  'Conselheiro',
] as const;
export type Person = {
  id: number;
  name: string;
  role: string;
  agency: string;
  contact: string;
  start_date: string | null;
  end_date: string | null;
  archived: number;
  revision: number;
};
