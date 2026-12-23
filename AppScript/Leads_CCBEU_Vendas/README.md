# Leads CCBEU Vendas

Sistema modular de distribuição balanceada (*round-robin*), controle de permissões (RBAC *fail-closed*), gestão de abas de vendedores e auditoria de inconsistências.

## Estrutura

- `src/appsscript.json` — escopos mínimos (`spreadsheets.currentonly`, `script.container.ui`, `userinfo.email`; sem escopos de Gmail não utilizados).
- `src/config.js` — constantes congeladas (`deepFreeze`) sem PII/e-mails hardcoded.
- `src/core/leadsDomain.js` — validação, planejamento *round-robin*, resolução dinâmica da coluna `Status` na auditoria (corrige divergência col F vs col I) e diff mínimo de editores.
- `src/adapters/` — `propertiesAdapter.js`, `authAdapter.js` (Fail-Closed + suporte a Shared Drives), `sheetsAdapter.js`.
- `src/services/` — `distributionService.js`, `auditService.js`, `permissionsService.js`, `vendorService.js` (todos com `LockService` e bloqueio contra mutação/exclusão de abas de sistema).
- `src/triggers/events.js` — entry points globais preservados.
- `src/dialog*.html` — templates HTML planos com construção DOM via `textContent` (proteção total contra XSS).
- `tests/leadsDomain.test.js` — testes unitários puros.

## Configuração (`ScriptProperties`)

| Chave | Obrigatório | Formato / Exemplo |
| --- | --- | --- |
| `ADMIN_EMAILS_JSON` | Recomendado | `["admin@dominio.org","gestao@dominio.org"]` |
| `GESTORA_EMAIL` | Opcional | `gestao@dominio.org` |
| `SELLER_EMAILS_JSON` | Opcional | `{"jose":"jose@dominio.org"}` |
| `SYSTEM_SHEETS_JSON` | Opcional | `["Dashboard","Config"]` (além de `Base_Geral`) |

> Sem `ADMIN_EMAILS_JSON`, apenas o proprietário da planilha consegue executar operações administrativas (`aplicarPermissoes`, `cadastrarVendedor`, `renomearVendedor`, `removerVendedor`, `reatribuirVendedor`).

## Migração e Deploy

1. Copie `.clasp.json.example` para `.clasp.json` e defina o `scriptId`.
2. Cadastre `ADMIN_EMAILS_JSON` (e opcionalmente `SELLER_EMAILS_JSON` / `SYSTEM_SHEETS_JSON`) em **Propriedades do script**.
3. Execute `clasp push` e autorize os escopos declarados em `src/appsscript.json`.
4. Verifique se `Base_Geral` e as abas de vendedores possuem cabeçalho na linha 1 (a auditoria detecta dinamicamente a coluna `Status`).
