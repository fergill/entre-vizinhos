import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { RotateCcw, UserRound, Printer, ArrowLeft } from 'lucide-react';
import './catalog.css';
import '../../src/views/access.css';
import './portal.css';
import '../../src/views/theme.css';
import './simular.js';
import Portal from '../../src/views/Portal';

function Profile() {
  const [month, choose] = useState(0);
  const periods = ['Dezembro', 'Novembro', 'Outubro'];
  return (
    <main className="demo-profile">
      <a href="#inicio">
        <ArrowLeft size={17} />
        Voltar ao portal
      </a>
      <p>MEU PERFIL · VISITANTE</p>
      <h1>Minhas faturas</h1>
      <p>Prévia com dados fictícios. No portal privado, cada morador encontra aqui seus PDFs.</p>
      <div role="group" aria-label="Competência">
        {periods.map((period, i) => (
          <button key={period} aria-pressed={month === i} onClick={() => choose(i)}>
            {period}
          </button>
        ))}
      </div>
      <article aria-live="polite">
        <small>EXEMPLO · SEM VALOR PARA PAGAMENTO</small>
        <h2>{periods[month]} de 2026</h2>
        <p>Unidade fictícia · Bloco A</p>
        <dl>
          <dt>Cota condominial</dt>
          <dd>R$ 500,00</dd>
          <dt>Fundo de reserva</dt>
          <dd>R$ 25,00</dd>
          <dt>Água</dt>
          <dd>R$ {45 - month * 5},00</dd>
          <dt>Total ilustrativo</dt>
          <dd>R$ {570 - month * 5},00</dd>
        </dl>
        <button onClick={() => window.print()}>
          <Printer size={16} /> Imprimir ou salvar em PDF
        </button>
      </article>
    </main>
  );
}
function Demo() {
  const [profile, set] = useState(location.hash === '#perfil');
  useEffect(() => {
    const update = () => {
      set(location.hash === '#perfil');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return (
    <>
      <div className="visita">
        <div>
          <p>
            <strong>Demonstração</strong>
            <span>Dados fictícios. Nada fica salvo.</span>
          </p>
          <a href={profile ? '#inicio' : '#perfil'}>
            <UserRound size={15} />
            {profile ? 'Portal' : 'Meu perfil'}
          </a>
          <button
            onClick={() => {
              location.hash = 'inicio';
              location.reload();
            }}
          >
            <RotateCcw size={15} />
            Reiniciar
          </button>
        </div>
      </div>
      {profile ? <Profile /> : <Portal name="Visitante" />}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Demo />);
