export const categories = [
  'Vidros e sacadas',
  'Reformas',
  'Arquitetura e ART',
  'Ar-condicionado',
  'Pisos',
  'Marcenaria',
  'Marmoraria',
  'Elétrica',
  'Encanamento',
  'Pintura',
  'Gesso e drywall',
  'Limpeza',
  'Redes de proteção',
  'Fechaduras',
  'Cortinas e persianas',
  'Eletrodomésticos e gás',
  'Carretos e entulho',
  'Materiais de construção',
  'Internet',
  'Serralheria',
  'Segurança e manutenção',
  'Saúde e bem-estar',
  'Pets e veterinária',
  'Costura',
  'Alimentação',
  'Outros',
];
export type Review = {
  id: string;
  professional_id: string;
  author: string;
  rating: number;
  service: string;
  service_date: string;
  comment: string;
  created_at: string;
};
export type Historical = {
  id: string;
  date: string;
  kind: string;
  service: string;
  text: string;
  source_ref: string;
  author: string;
};
export type Professional = {
  id: string;
  name: string;
  category: string;
  specialty: string;
  phone: string;
  created_at: string;
  reviews: Review[];
  phones?: string[];
  source?: string;
  source_ids?: number[];
  first_mention?: string;
  last_mention?: string;
  url?: string;
  history?: Historical[];
  status?: string;
};
