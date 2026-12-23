# Controle de Receptiva

Gerador em lote de tabelas mensais de dias úteis (excluindo domingos e feriados nacionais via cache + retry exponencial com jitter).

## Estrutura

- `src/appsscript.json` — escopos mínimos (`spreadsheets.currentonly`, `script.container.ui`, `script.external_request`).
- `src/config.js` — constantes congeladas (`deepFreeze`) e chaves de propriedades.
- `src/core/receptiveDomain.js` — validação estrita de mês/ano/vendedoras, feriados ISO `YYYY-MM-DD`, cálculo UTC sem drift e geração de matriz em lote.
- `src/adapters/` — `sheetsAdapter.js` (largura do botão corrigida em px), `holidaysAdapter.js` (`CacheService` 6h + validação de tamanho), `propertiesAdapter.js` (`LockService` ao cadastrar vendedora).
- `src/services/receptiveService.js` — fluxo iterativo com limite de tentativas (sem recursão infinita).
- `src/triggers/events.js` — contratos preservados (`onOpen`, `gerarTabelasComPrompt`, `gerarTabelas`, `testarSistema`, `gerarTabelasPorMesAno`, `gerarTabelasPorMesAnoEmLotes`, `obterFeriados`, `calcularDiasUteis`, `obterOuCriarAba`, `configurarAba`, `obterListaVendedoras`, `adicionarNovoVendedor`, `solicitarMes`, `solicitarAno`, `validarEntradas`, `solicitarVendedoras`, `perguntarContinuar`).
- `tests/receptiveDomain.test.js` — testes unitários puros.

## Configuração (`ScriptProperties` / `DocumentProperties`)

| Chave | Escopo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `HOLIDAYS_API_URL` | Script | Não | Sobrescreve URL HTTPS da API de feriados |
| `VENDEDORAS_PADRAO_JSON` | Script | Não | Sobrescreve lista padrão de vendedoras (array JSON) |
| `VENDEDORAS_CUSTOM` | Document | Automático | Lista persistida ao adicionar vendedor pela UI |

## Migração e Deploy

1. Copie `.clasp.json.example` para `.clasp.json` e defina o `scriptId`.
2. Execute `clasp push` e autorize os escopos.
3. Reabra a planilha para disparar `onOpen()` e valide `testarSistema()`.
