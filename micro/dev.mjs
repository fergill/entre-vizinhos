import { startLab } from './lab.mjs';
const offline = process.argv.find((a) => a.startsWith('--offline='))?.split('=')[1];
const lab = await startLab({ port: 8787, offline });
console.log('Entre Vizinhos · laboratório local', lab.origin);
if (offline) console.log('Serviço desligado', offline);
if (lab.resident)
  console.log('Administração', lab.admin, '\nMoradora Lia', lab.resident, '\nMorador Ivo', lab.other);
console.log('Dados fictícios. Ao encerrar, todos os dados e códigos serão descartados.');
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    await lab.dispose();
    process.exit(0);
  });
