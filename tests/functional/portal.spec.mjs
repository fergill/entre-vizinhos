import { synthetic } from '../integration/fixture.mjs';
import { test, expect, section, button, login } from './portal.mjs';

test('um código inválido não libera o catálogo', async ({ page, portal }) => {
  await page.goto(portal.origin + '/#indicacoes');
  await page.getByLabel('Seu código de acesso').fill('codigo-de-teste-invalido');
  await button(page, 'Entrar na comunidade').click();
  await expect(page.getByRole('alert')).toContainText('Código inválido');
  await expect(page.getByLabel('Buscar profissional ou serviço')).toHaveCount(0);
});

test('convite criado pela administração permite entrar e sair', async ({ admin, browser, portal }) => {
  await button(admin, 'Gerenciar acessos').click();
  await admin.getByPlaceholder(/Primeiro nome ou identificação/).fill('Morador de teste');
  await button(admin, 'Criar convite').click();
  const code = await admin.getByLabel('Código pessoal').inputValue();
  const p = await browser.newPage();
  try {
    await login(p, portal.origin, code);
    await expect(button(p, 'Gerenciar acessos')).toHaveCount(0);
    await button(p, 'Sair').click();
    await expect(p.getByLabel('Seu código de acesso')).toBeVisible();
    await p.reload();
    await expect(p.getByLabel('Seu código de acesso')).toBeVisible();
  } finally {
    await p.close();
  }
});

test('no celular, o morador encontra a veterinária no catálogo', async ({ resident: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await section(p, 'Indicações');
  await expect(p.getByText(synthetic.length + ' profissionais encontrados')).toBeVisible();
  await p.getByLabel('Buscar profissional ou serviço').fill('veterinaria');
  await expect(p.getByText('1 profissional encontrado', { exact: true })).toBeVisible();
  await button(p, 'Ver detalhes de Clínica de teste').click();
  await expect(p.getByRole('dialog')).toContainText('Divulgação da profissional');
});

test('chamado privado, resolução pela gestão e reabertura pelo autor', async ({
  admin,
  resident,
  portal,
  browser,
}) => {
  const title = 'Lâmpada do corredor';
  await button(resident, 'Abrir chamado').click();
  const form = resident.getByRole('dialog');
  await form.getByLabel('Assunto').fill(title);
  await form.getByLabel('Local').fill('Primeiro andar');
  await form.getByLabel('Descrição').fill('A luz apagou ontem.');
  await button(form, 'Registrar chamado').click();
  await expect(form).toContainText(title);
  const other = await browser.newPage();
  try {
    await login(other, portal.origin, portal.other);
    await section(other, 'Chamados');
    await expect(other.getByText('Nenhum chamado nesta lista')).toBeVisible();
    await expect(other.getByText(title)).toHaveCount(0);
  } finally {
    await other.close();
  }
  await section(admin, 'Chamados');
  await admin.getByRole('button', { name: /Lâmpada do corredor/ }).click();
  await admin.getByLabel('Situação').selectOption('resolvido');
  await admin.getByLabel('Resposta da gestão').fill('Lâmpada substituída.');
  await button(admin, 'Salvar resposta e situação').click();
  await expect(admin.getByRole('dialog')).toContainText('Lâmpada substituída.');
  await resident.reload();
  await section(resident, 'Chamados');
  await button(resident, 'Resolvidos').click();
  await resident.getByRole('button', { name: /Lâmpada do corredor/ }).click();
  await form.getByLabel(/Por que o problema continua/).fill('A luz voltou a piscar.');
  await button(form, 'Reabrir chamado').click();
  await expect(form).toContainText('A luz voltou a piscar.');
  await expect(form.getByLabel('Complementar o chamado')).toBeVisible();
});

test('aviso publicado fica visível ao morador sem controles de edição', async ({ admin, resident }) => {
  await section(admin, 'Avisos');
  await button(admin, 'Novo aviso').click();
  await admin.getByLabel('Título').fill('Revisão do elevador');
  await admin.getByLabel('Comunicado').fill('Visita técnica às dez horas.');
  await button(admin, 'Publicar aviso').click();
  await expect(admin.getByText('Revisão do elevador', { exact: true })).toBeVisible();
  await section(resident, 'Avisos');
  await expect(resident.getByText('Visita técnica às dez horas.')).toBeVisible();
  await expect(button(resident, 'Novo aviso')).toHaveCount(0);
});

test('a regra de convivência persiste separada do mural', async ({ admin, resident }) => {
  await section(admin, 'Convivência');
  await button(admin, 'Nova regra').click();
  await admin.getByLabel('Título').fill('Uso do salão');
  await admin.getByLabel('Orientação').fill('Devolva as cadeiras após o uso.');
  await button(admin, 'Publicar regra').click();
  await expect(admin.getByText('Uso do salão', { exact: true })).toBeVisible();
  await section(resident, 'Convivência');
  await expect(resident.getByText('Uso do salão')).toBeVisible();
  await section(resident, 'Avisos');
  await expect(resident.getByText('Nenhum aviso nesta seção')).toBeVisible();
  await expect(resident.getByText('Uso do salão')).toHaveCount(0);
});

test('empresa contratada mantém o orçamento em reais após recarregar', async ({ admin }) => {
  await section(admin, 'Empresas');
  await button(admin, 'Cadastrar empresa').click();
  const form = admin.getByRole('dialog');
  await form.getByLabel('Empresa', { exact: true }).fill('Limpeza Exemplo');
  await form.getByLabel('Serviço contratado').fill('Limpeza dos corredores');
  await form.getByLabel('Início do contrato').fill('2025-01-01');
  await form.getByLabel('Funcionários no prédio').fill('3');
  await form.getByLabel(/Orçamento mensal/).fill('1.234,56');
  await button(form, 'Salvar ficha').click();
  await expect(form).toHaveCount(0);
  await admin.reload();
  const card = admin.getByRole('article').filter({ hasText: 'Limpeza Exemplo' });
  await expect(card).toContainText(/1\.234,56/);
  await expect(card).toContainText('Vigente');
});

test('regulamento PDF liberado aparece na busca com a página correta', async ({
  admin,
  resident,
  browser,
}) => {
  const pdf = await browser.newPage();
  await pdf.setContent(
    '<p>O prazo de reserva do jardim é de 15 dias corridos para todos os moradores.</p>',
  );
  const buffer = await pdf.pdf();
  await pdf.close();
  await section(admin, 'Convivência');
  await button(admin, 'Anexar regulamento').click();
  await admin.getByLabel('Nome do documento').fill('Normas do jardim');
  await admin
    .getByLabel('Arquivo PDF')
    .setInputFiles({ name: 'normas.pdf', mimeType: 'application/pdf', buffer });
  await admin.getByRole('checkbox').check();
  await button(admin, 'Salvar documento').click();
  await expect(admin.getByText('Normas do jardim', { exact: true })).toBeVisible({ timeout: 15000 });
  await section(resident, 'Perguntar à IA');
  await resident.getByLabel('Sua pergunta').fill('Qual o prazo de reserva do jardim?');
  await button(resident, 'Buscar trechos').click();
  await expect(resident.getByRole('blockquote')).toContainText('15 dias');
  await expect(resident.getByRole('link', { name: /Normas do jardim.*pág. 1/ })).toBeVisible();
});

test('PDF individual disponível apenas à conta escolhida e à administração', async ({
  admin,
  resident,
  browser,
  portal,
}) => {
  const page = await browser.newPage();
  await page.setContent('<p>Teste de competência</p>');
  const buffer = await page.pdf();
  await page.close();
  await button(admin, 'Faturas').click();
  await admin.getByLabel('Morador', { exact: true }).selectOption('Lia');
  await admin.getByLabel('Competência').fill('2026-11');
  await admin
    .getByLabel(/Fatura em PDF/)
    .setInputFiles({ name: 'teste.pdf', mimeType: 'application/pdf', buffer });
  admin.on('dialog', (d) => d.accept());
  await button(admin, 'Enviar fatura').click();
  await expect(admin.getByText('Fatura enviada.')).toBeVisible();
  await button(resident, 'Meu perfil').click();
  const link = resident.getByRole('link', { name: /Baixar PDF/ });
  await expect(link).toBeVisible();
  const url = portal.origin + (await link.getAttribute('href'));
  const response = await resident.request.get(url);
  expect(response.status()).toBe(200);
  expect((await response.body()).equals(buffer)).toBe(true);
  const other = await browser.newPage();
  try {
    expect((await other.request.get(url)).status()).toBe(401);
    await login(other, portal.origin, portal.other);
    expect((await other.request.get(url)).status()).toBe(404);
    await button(other, 'Meu perfil').click();
    await expect(other.getByText('Nenhuma fatura disponível.')).toBeVisible();
  } finally {
    await other.close();
  }
  await button(admin, 'Excluir').click();
  await expect(admin.getByText('Fatura excluída.')).toBeVisible();
  expect((await resident.request.get(url)).status()).toBe(404);
});

test('ajuda no celular e no computador separa os canais da Lello e do portal', async ({ resident }) => {
  for (const width of [320, 390, 861, 1141, 1251, 1360]) {
    await resident.setViewportSize({ width, height: 850 });
    await resident.getByRole('link', { name: 'Ajuda', exact: true }).click();
    await expect(resident.getByRole('heading', { name: 'Central de ajuda' })).toBeVisible();
    expect(await resident.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await resident.reload();
  const search = resident.getByLabel('Buscar na ajuda');
  await search.fill('assembleia');
  await expect(resident.locator('details')).toHaveCount(1);
  await search.fill('PRESTACAO');
  await resident.getByText('Onde vejo a prestação de contas e os documentos?').click();
  await expect(resident.getByText(/No app da Lello, selecione a unidade/)).toBeVisible();
  await search.fill('xyz987');
  await expect(resident.getByText(/Nenhum guia encontrado/)).toBeVisible();
  await button(resident, 'Limpar busca').click();
  await resident.getByText(/Como instalar o app/).click();
  await expect(resident.getByRole('link', { name: /Android/ })).toHaveAttribute(
    'href',
    /^https:\/\/play\.google\.com\//,
  );
  await expect(resident.getByRole('link', { name: /iPhone/ })).toHaveAttribute(
    'href',
    /^https:\/\/apps\.apple\.com\//,
  );
  await resident.getByText('Como abrir e acompanhar um chamado?').click();
  await resident.getByText('Ir para Chamados').click();
  await expect(button(resident, 'Abrir chamado')).toBeVisible();
});
