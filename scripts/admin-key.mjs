import { randomBytes, createHash } from 'node:crypto';
const code = 'ev_' + randomBytes(32).toString('base64url');
console.log(
  'Guarde este código de administradora no seu gerenciador de senhas. Não compartilhe no grupo.\n' +
    code,
);
console.log(
  '\nConfigure somente o hash abaixo como segredo ADMIN_KEY_HASH:\n' +
    createHash('sha256').update(code).digest('hex'),
);
