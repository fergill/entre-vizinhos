import { categories } from '../../src/shared/catalog';
export const examples = [
  ['Vidraçaria', 'Envidraçamento de sacadas, ajuste de roldanas e box.'],
  ['Equipe de reformas', 'Reformas de cozinhas e banheiros com planejamento por etapa.'],
  ['Escritório de projetos', 'Projeto de interiores e documentação de reforma.'],
  ['Técnico de climatização', 'Instalação e higienização de aparelhos split.'],
  ['Assentador de pisos', 'Pisos vinílicos e rodapés sob medida.'],
  ['Marceneira', 'Armários planejados e portas ripadas para lavanderias pequenas.'],
  ['Oficina de pedras', 'Bancadas e soleiras de cozinha em granito.'],
  ['Eletricista', 'Instalação de luminárias, tomadas e interruptores.'],
  ['Encanador', 'Conserto de pequenos vazamentos e troca de torneiras.'],
  ['Pintora', 'Pintura de apartamentos e correção de paredes.'],
  ['Equipe de gesso', 'Forros, divisórias e sancas.'],
  ['Diarista', 'Limpeza pós-obra e faxina residencial.'],
  ['Instalador de telas', 'Redes de proteção para crianças e gatos.'],
  ['Chaveiro', 'Ajuste de fechaduras e instalação de fechadura digital.'],
  ['Ateliê de cortinas', 'Persianas e cortinas sob medida.'],
  ['Assistência técnica', 'Manutenção de lavadoras de roupa e geladeiras.'],
  ['Equipe de mudanças', 'Pequenas mudanças com desmontagem de móveis.'],
  ['Loja de materiais', 'Entrega agendada de materiais de acabamento.'],
  ['Técnica de redes', 'Configuração de roteadores e pontos de internet.'],
  ['Serralheria', 'Suportes sob medida, portões e reparos em metal.'],
  ['Manutenção predial', 'Revisão de interfones e portões de áreas comuns.'],
  ['Professora de pilates', 'Aulas individuais e em pequenos grupos.'],
  ['Veterinária em domicílio', 'Atendimento de cães e gatos em casa, com vacinação agendada.'],
  ['Costureira', 'Ajustes de roupas e bainhas.'],
  ['Cozinheira', 'Marmitas da semana e encomendas para festas.'],
].map(([name, specialty], i) => {
  const time = new Date(Date.now() - (i === 22 ? 0 : 1 + ((i * 7) % 25)) * 86400000).toISOString();
  const service = categories[i],
    sample = i === 22,
    kind = sample ? 'divulgacao' : i === 4 ? 'ressalva' : 'experiencia';
  return {
    id: 'demo-' + i,
    name,
    category: service,
    specialty,
    created_at: time,
    phone: '',
    source: 'exemplo',
    status: sample ? 'Divulgação da profissional' : i === 4 ? 'Com ressalvas' : 'Experiência relatada',
    history: [
      {
        id: 'h' + i,
        date: time.slice(0, 10),
        service,
        kind,
        author: 'Exemplo',
        source_ref: 'Demonstração',
        text: sample
          ? 'Atendo os pets em casa. Podemos combinar o melhor horário para a visita.'
          : i === 4
            ? 'Gostei do acabamento, mas a entrega levou dois dias a mais do que combinamos.'
            : [
                'Respondeu no mesmo dia e explicou cada item do orçamento.',
                'Chegou no horário e deixou tudo organizado no fim do serviço.',
                'Em casa, deu certo. Eu chamaria de novo.',
                'Combinamos tudo antes e o valor ficou dentro do orçamento.',
              ][i % 4],
      },
    ],
    reviews: sample
      ? []
      : [
          {
            id: 'r' + i,
            author: 'Morador de exemplo',
            rating: i === 4 ? 3 : 5,
            service,
            service_date: time.slice(0, 10),
            comment: i === 4 ? 'Houve atraso na entrega.' : 'Serviço concluído conforme combinado.',
            created_at: time,
          },
        ],
  };
});
