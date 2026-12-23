# Controle de Atendimentos

Automação de registro de atendimentos, indicadores de dashboard e agendamento via **Google Calendar API v3 (Advanced Service)**.

## Estrutura

- `src/appsscript.json` — escopos mínimos (`spreadsheets.currentonly`, `calendar.events`, `script.container.ui`) e serviço avançado `Calendar v3`.
- `src/config.js` — constantes congeladas (`deepFreeze`) e nomes das chaves de `ScriptProperties`.
- `src/core/attendanceDomain.js` — validação de payload, próximo ID baseado no máximo real, contadores com `Map`, parsing de `EMAILS_POR_SETOR_JSON` e cálculo ISO sem drift UTC.
- `src/adapters/` — `sheetsAdapter.js`, `calendarAdapter.js` (retry + jitter), `cacheAdapter.js` (idempotência SHA-256), `configAdapter.js`.
- `src/services/` — `attendanceService.js` e `dashboardService.js`.
- `src/triggers/events.js` — contratos preservados (`onEdit`, `novoAtendimento`, `registrarAtendimento`, `contarIndicadores`, `criarEventoCalendario`, `obterAba`, `validarCampoObrigatorio`, `obterProximoId`).
- `tests/attendanceDomain.test.js` — testes unitários puros.

## Configuração Obrigatória (`ScriptProperties`)

| Chave | Obrigatório | Formato / Exemplo |
| --- | --- | --- |
| `EMAILS_POR_SETOR_JSON` | Sim (para notificação) | `{"Comercial":["time-comercial@dominio.org"],"TI":["ti@dominio.org"]}` |
| `CALENDAR_ID` | Não (padrão `primary`) | `primary` ou ID do calendário compartilhado |

## Migração e Deploy

1. Copie `.clasp.json.example` para `.clasp.json` e defina o `scriptId`.
2. Cadastre `EMAILS_POR_SETOR_JSON` nas **Propriedades do script**.
3. Execute `clasp push` e autorize os escopos (`spreadsheets.currentonly`, `calendar.events`, `script.container.ui`).
4. Teste `registrarAtendimento()` e `contarIndicadores()` pela planilha.
