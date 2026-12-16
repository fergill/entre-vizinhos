# Arquitetura e decisões técnicas

## Fluxo de uma fatura

A emissão de faturas separa o transporte HTTP, as políticas de acesso e a persistência. A implementação MVC e os microsserviços usam o mesmo núcleo.

| Etapa | Implementação | Responsabilidade |
| --- | --- | --- |
| 1. Entrada | [Controlador HTTP](../src/controllers/invoices.ts) | Converte formulário e sessão em dados tipados. Mapeia erros de negócio para códigos HTTP |
| 2. Aplicação | [Casos de uso](../src/billing/application/invoices.ts) | Orquestra listagem, leitura, emissão e exclusão. Recebe repositório, relógio e gerador de ID |
| 3. Domínio | [Regras puras](../src/billing/domain/rules.ts) | Decide o destinatário permitido, o limite e o formato da competência. Não abre conexões |
| 4. Persistência | [Adaptador D1](../src/billing/adapters/d1.ts) | Implementa a porta InvoiceStore. Só traz o PDF de um morador se o ID e o titular coincidem |
| 5. Alternativa em teste | [Testes unitários](../tests/unit/invoices.test.mjs) | Substitui o banco por funções em memória e fixa data e ID |

A seta contínua representa uma chamada. A pontilhada mostra que o adaptador implementa um contrato definido pela aplicação.

```mermaid
flowchart TD
  A["Controlador HTTP"] --> B["Casos de uso"]
  B --> C["Regras de domínio"]
  B --> D["Porta InvoiceStore"]
  E["Adaptador D1"] -.-> D
  F["Repositório de teste"] -.-> D
  E --> G[("D1 de Identidade")]
```

## Decisões de arquitetura

**ADR 01 · Limite do módulo de faturas.** O gateway e os três serviços continuam separados. Dentro de Identidade, faturas usa portas e adaptadores. A separação em camadas organiza responsabilidades. A regra de dependências da arquitetura em cebola impede que o núcleo importe HTTP ou banco. O custo é manter interfaces e adaptadores. As demais áreas preservam os controladores e modelos existentes.

**ADR 02 · Evitar duplicatas no banco.** Não basta consultar se a fatura existe e depois gravar. Dois envios podem consultar a mesma competência antes da primeira gravação. A restrição de unicidade e o INSERT condicional resolvem a disputa. Um envio recebe 201 e o outro 409. Veja R03.

**ADR 03 · Identidade é a fonte de permissões.** Um gestor de manutenção não ganha acesso financeiro. Na consulta do morador, o caso de uso substitui o destinatário solicitado pelo identificador da sessão. O adaptador também filtra o download no SQL. A indisponibilidade da identidade impede acesso privado. Os dois modelos de servidor exercitam essas regras.

**ADR 04 · Demonstração separada.** O endereço público oferece uma simulação de três competências com impressão. Não contém a base real, formulário para envio de fatura ou autorização de acesso. É possível visitar diretamente o endereço com o sufixo #perfil. Na versão privada o PDF é o documento original enviado pela administração.

## Como reproduzir

Use Node 24 e execute npm ci na raiz. Para testar somente o domínio, rode npm run test:unit. Para comparar as duas arquiteturas, use npm run test:regression. Para a suíte completa, instale o navegador com npx playwright install chromium e execute npm run ci. O workflow inclui uma tarefa de regressão em push e pull request. A execução no GitHub depende do envio do repositório.

| Caso | Garantia | Implementação |
| --- | --- | --- |
| A01 | Núcleo de faturas sem dependência de HTTP, infraestrutura ou adaptador | [Arquitetura](../tests/regression/architecture.test.mjs) |
| A02 | Cada Worker compila somente os controladores esperados | Mesmo arquivo |
| A03 | O controlador HTTP recebe os casos de uso e não cria o adaptador D1 | [Composição](../src/billing/composition.ts) |
| R01 | Preserva 118 indicações sintéticas, 92 relatos e uma divulgação veterinária | [Contratos compartilhados](../tests/regression/portal.test.mjs) |
| R02 | Preserva privacidade, tempo acumulado e rejeição de edição obsoleta | Mesmo arquivo |
| R03 | Duas emissões concorrentes geram um registro | Mesmo arquivo |
| R04 | Gestor de chamados não pode ler ou excluir fatura alheia | Mesmo arquivo |
| R05 | Sessão revogada perde acesso e conta homônima não herda documentos | Mesmo arquivo |
| Navegador | Em 375 e 1280 px, o perfil troca de competência, reinicia e volta ao catálogo com veterinária | [Demonstração](../tests/functional/demo.spec.mjs) |

Cada cenário R roda em ambiente novo, uma vez no MVC e outra nos microsserviços. As asserções usam resultados esperados explícitos para evitar que um defeito comum às duas versões passe despercebido. O catálogo de teste não comprova a completude de um histórico real de WhatsApp.
