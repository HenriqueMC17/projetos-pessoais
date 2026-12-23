# Google Apps Script Ecosystem — Suite Modular (V8)

Suíte de 4 projetos Google Apps Script refatorados em camadas coesas (`core/`, `adapters/`, `services/`, `triggers/`, `utils/`) com manifestos `appsscript.json` de menor privilégio, `LockService`, idempotência, *retry* com *backoff + jitter*, mitigação de XSS e testes unitários puros executáveis em Node.js (`node --test`).

## Arquitetura Padrão

Cada projeto segue o layout compatível com `clasp` (`"rootDir": "src"`):

```text
<projeto>/
├── .clasp.json.example
├── .claspignore
├── README.md
├── src/
│   ├── appsscript.json      # Escopos OAuth mínimos + runtime V8 + Stackdriver
│   ├── config.js            # Constantes imutáveis (deepFreeze) e chaves de PropertiesService
│   ├── core/                # Domínio puro (sem APIs GAS, 100% testável)
│   ├── adapters/            # Sheets, Calendar v3, Cache, Properties, Auth, Holidays
│   ├── services/            # Casos de uso com LockService e logging estruturado
│   ├── triggers/            # Entry points globais (contratos preservados)
│   ├── utils/               # PureUtils, AppLogger (JSON + redação PII), LockUtils, RetryUtils, ErrorHandler
│   └── *.html               # Templates planos (evita achatamento de subpastas no clasp)
└── tests/
    └── *.test.js            # Testes unitários nativos (`node --test`)
```

## Projetos

| Projeto | Domínio | Escopos OAuth | Variáveis em `ScriptProperties` |
| --- | --- | --- | --- |
| [Controle_de_Atendimentos](./Controle_de_Atendimentos) | Registro e dashboard de atendimentos + Calendar v3 | `spreadsheets.currentonly`, `calendar.events`, `script.container.ui` | `EMAILS_POR_SETOR_JSON` (obrigatório), `CALENDAR_ID` (opcional) |
| [Controle_de_Receptiva](./Controle_de_Receptiva) | Tabelas de dias úteis + API de feriados com cache | `spreadsheets.currentonly`, `script.container.ui`, `script.external_request` | `HOLIDAYS_API_URL` (opcional), `VENDEDORAS_PADRAO_JSON` (opcional) |
| [Leads_CCBEU_Vendas](./Leads_CCBEU_Vendas) | Distribuição balanceada, permissões RBAC e auditoria | `spreadsheets.currentonly`, `script.container.ui`, `userinfo.email` | `ADMIN_EMAILS_JSON`, `GESTORA_EMAIL`, `SELLER_EMAILS_JSON`, `SYSTEM_SHEETS_JSON` |
| [Verificao_de_Duplicidade](./Verificao_de_Duplicidade) | Detecção manual e em tempo real via notas | `spreadsheets.currentonly`, `script.container.ui` | Nenhuma |

## Validação Local

```powershell
node scripts/verify.mjs
node --test "Controle_de_Atendimentos/tests/*.test.js" "Controle_de_Receptiva/tests/*.test.js" "Leads_CCBEU_Vendas/tests/*.test.js" "Verificao_de_Duplicidade/tests/*.test.js"
```

A validação também roda automaticamente via [apps-script-ci.yml](../.github/workflows/apps-script-ci.yml).

## Deploy com `clasp`

1. Copie `.clasp.json.example` para `.clasp.json` dentro do projeto e preencha `scriptId`.
2. `.clasp.json` é ignorado no Git (`.gitignore`).
3. Configure as variáveis obrigatórias em **Configurações do projeto > Propriedades do script**.
4. Execute `clasp push` e reautorize os escopos declarados em `src/appsscript.json`.
