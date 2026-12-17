import { useState } from 'react';
import { ArrowUpRight, ChevronDown, Search, Smartphone, X } from 'lucide-react';
import './help.css';

const guides = [
  {
    title: 'Como instalar o app da Lello e fazer o primeiro acesso?',
    terms: 'baixar login cadastro senha android iphone celular entrar',
    steps: [
      'Use o link do seu celular abaixo. Na loja, confira se o aplicativo é da Lello antes de instalar.',
      'Abra o app e faça o cadastro, mesmo que já use o portal da Lello pelo navegador. Siga a confirmação indicada na tela.',
      'Confira se aparecem o condomínio e a unidade corretos. Se a unidade não aparecer, peça à administradora que verifique seu vínculo.',
    ],
    links: [
      [
        'Android · Google Play',
        'https://play.google.com/store/apps/details?id=app.lello.morar.viver&hl=pt_BR',
      ],
      ['iPhone · App Store', 'https://apps.apple.com/br/app/lello-para-moradores/id1583983294'],
    ],
  },
  {
    title: 'Onde encontro a segunda via do boleto?',
    terms: '2ª via 2a via 2 via pagamento fatura taxa mensal',
    steps: [
      'No app da Lello, confira a unidade e abra Resolva Fácil.',
      'Procure os boletos e selecione o mês desejado.',
      'Abra a segunda via e confira a unidade, o valor e o vencimento. Se o boleto não aparecer, consulte a Lello.',
    ],
  },
  {
    title: 'Como reservar o salão de festas ou agendar uma mudança?',
    terms: 'reservas área comum churrasqueira horário',
    steps: [
      'Consulte as regras do condomínio antes de escolher uma data.',
      'No app, procure a área de reservas e escolha o espaço ou a opção de mudança, se disponível.',
      'Confira as condições e o horário, envie a solicitação e acompanhe o status em Resolva Fácil. Aguarde a confirmação antes de contar com a reserva.',
    ],
    links: [['Consultar regras do condomínio', '#convivencia']],
  },
  {
    title: 'Como participar de uma assembleia digital?',
    terms: 'reunião votação votar pauta edital',
    steps: [
      'Leia o edital para saber a data, o horário, quem pode votar e qual plataforma será usada.',
      'Se a reunião for pelo app da Lello, abra Resolva Fácil e procure a assembleia digital da sua unidade.',
      'Siga as instruções da convocação. Se o evento não aparecer, confirme seu cadastro e o canal da reunião com a administração.',
    ],
  },
  {
    title: 'Onde vejo a prestação de contas e os documentos?',
    terms: 'balancete despesas gastos receitas financeiro',
    steps: [
      'No app da Lello, selecione a unidade e abra Resolva Fácil.',
      'Procure a prestação de contas ou os documentos do condomínio e escolha o período que deseja consultar.',
      'Se faltar um mês, informe à administradora qual período você procurou.',
    ],
  },
  {
    title: 'Como cadastrar um morador, inquilino ou veículo?',
    terms: 'unidades carro garagem locatário acesso',
    steps: [
      'Abra Unidades no app da Lello e confira o apartamento selecionado.',
      'Procure a opção correspondente à pessoa ou ao veículo. Para inquilinos, verifique a opção de liberação de acesso.',
      'Preencha os dados no próprio app e confira se a alteração foi registrada. As permissões dependem do seu perfil.',
    ],
  },
  {
    title: 'Como autorizar a entrada de um visitante ou prestador?',
    terms: 'portaria liberar convidado serviço',
    steps: [
      'Procure a liberação de visitantes ou prestadores no app da Lello.',
      'Informe os dados solicitados e confira a unidade e a data antes de confirmar.',
      'Se o recurso não estiver disponível, confirme com a portaria como autorizar a entrada.',
    ],
  },
  {
    title: 'Onde registro uma ocorrência e vejo a resposta do síndico?',
    terms: 'livro reclamação queixa problema manutenção chamado',
    steps: [
      'Se o condomínio usa o livro de ocorrências da Lello, abra essa opção no aplicativo e descreva o problema e o local.',
      'Volte ao livro de ocorrências para consultar a resposta do síndico.',
      'Os chamados do Entre Vizinhos ficam separados. Registrar aqui não envia a ocorrência à Lello.',
    ],
  },
];
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function Help() {
  const [query, setQuery] = useState('');
  const words = normalize(query.trim()).split(/\s+/);
  const matches = (s: string) => words.every((word) => normalize(s).includes(word));
  const results = guides.filter((g) => matches('Lello app aplicativo ' + g.title + ' ' + g.terms));
  const ticket = matches(
    'Entre Vizinhos como abrir acompanhar chamado reclamação problema manutenção síndico timer prazo',
  );
  const count = results.length + Number(ticket);
  return (
    <div className="ev-help">
      <section>
        <h1>Central de ajuda</h1>
        <div className="help-search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Buscar na ajuda"
            placeholder="Buscar por boleto, reserva, assembleia…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button aria-label="Limpar busca" onClick={() => setQuery('')}>
              <X size={18} />
            </button>
          )}
        </div>
        <p role="status">
          {count
            ? count === 1
              ? '1 guia encontrado'
              : count + ' guias encontrados'
            : 'Nenhum guia encontrado. Tente “boleto” ou “reserva”.'}
        </p>
        {results.length > 0 && (
          <>
            <h2>Aplicativo da Lello</h2>
            {results.map((g) => (
              <details key={g.title}>
                <summary>
                  {g.title}
                  <ChevronDown size={18} />
                </summary>
                <ol>
                  {g.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {g.links?.map(([label, url]) =>
                  url.startsWith('#') ? (
                    <a key={url} href={url}>
                      {label}
                    </a>
                  ) : (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                      {label} <ArrowUpRight size={16} />
                    </a>
                  ),
                )}
              </details>
            ))}
          </>
        )}
        {ticket && (
          <>
            <h2>Entre Vizinhos</h2>
            <details>
              <summary>
                Como abrir e acompanhar um chamado?
                <ChevronDown size={18} />
              </summary>
              <ol>
                <li>Em Chamados, toque em Abrir chamado.</li>
                <li>
                  Escolha a categoria, informe o assunto, o local e o que aconteceu. Toque em Registrar
                  chamado.
                </li>
                <li>
                  Volte a Chamados para acompanhar o tempo pendente e ler as respostas da gestão. Em
                  caso de urgência, avise também a portaria.
                </li>
              </ol>
              <a href="#chamados">Ir para Chamados</a>
            </details>
          </>
        )}
      </section>
      <aside>
        <Smartphone size={25} />
        <h2>Precisa falar com a Lello?</h2>
        <p>Os menus podem variar conforme a versão do app e os serviços do condomínio.</p>
        <a
          href="https://www.lellocondominios.com.br/app-lello-moradores/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Conhecer o aplicativo <ArrowUpRight size={16} />
        </a>
        <a
          href="https://www.lellocondominios.com.br/resolva-facil/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Resolva Fácil da Lello <ArrowUpRight size={16} />
        </a>
        <p>Esta ajuda é independente da Lello. Não informe senhas nem códigos de acesso aqui.</p>
      </aside>
    </div>
  );
}
