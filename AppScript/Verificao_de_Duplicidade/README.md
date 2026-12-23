# Verificação de Duplicidade

Motor de detecção de duplicidades manual e em tempo real (`onEdit`) utilizando exclusivamente notas nas células (preservando formatação e notas manuais do usuário).

## Estrutura

- `src/appsscript.json` — escopos mínimos (`spreadsheets.currentonly`, `script.container.ui`).
- `src/config.js` — constantes congeladas (`deepFreeze`) e limite de itens exibidos na modal.
- `src/core/duplicateDomain.js` — análise manual e avaliação de edição única ou colagem em bloco em O(N + M), preservando notas manuais e limpando notas obsoletas.
- `src/adapters/sheetsAdapter.js` — leitura/escrita em lote de valores e notas (suporta colunas não adjacentes).
- `src/services/duplicateService.js` — orquestração sob `LockService` (`toast` em colagens múltiplas e `alert` em edição simples).
- `src/triggers/events.js` — contratos preservados (`onOpen`, `onEdit`, `verificarDuplicadosManual`, `verificarDuplicadoEmTempoReal`, `normalizarTexto`).
- `tests/duplicateDomain.test.js` — testes unitários puros.

## Deploy

1. Copie `.clasp.json.example` para `.clasp.json` e defina o `scriptId`.
2. Execute `clasp push` e autorize os escopos.
3. Reabra a planilha para exibir o menu `Utilitários > Verificar Duplicados`.
