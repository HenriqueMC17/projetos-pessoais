/**
 * Configurações imutáveis do Sistema de Distribuição de Leads.
 * Zero e-mails/PII hardcoded: administradores, gestora e abas do sistema vêm de ScriptProperties.
 */

const CONFIG = (function deepFreeze(obj) {
  Object.freeze(obj);
  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  });
  return obj;
})({
  APP_NAME: 'LeadsCCBEUVendas',
  SHEET_BASE_GERAL: 'Base_Geral',
  COLUNA_ID: 1,
  COLUNA_RESPONSAVEL: 5,
  COLUNA_STATUS: 6,
  COLUNA_PRIMEIRO_CONTATO: 7,
  BASE_AUDIT_COLS: 9,
  SELLER_SHEET: {
    HEADERS: [
      'ID',
      'Nome',
      'Telefone (DDD+Número)',
      'Cidade',
      'Vendedor_Responsável',
      'Status',
      'Data_Primeiro_Contato',
      'Data_Retorno',
      'Observações'
    ],
    TOTAL_COLS: 9,
    DEFAULT_STATUS_INDEX: 5,
    HEADER_BG: '#003366',
    HEADER_FG: '#FFFFFF',
    HEADER_FONT_SIZE: 11,
    HEADER_HEIGHT_PX: 30
  },
  PROPERTIES: {
    ADMIN_EMAILS_JSON: 'ADMIN_EMAILS_JSON',
    GESTORA_EMAIL: 'GESTORA_EMAIL',
    SELLER_EMAILS_JSON: 'SELLER_EMAILS_JSON',
    SYSTEM_SHEETS_JSON: 'SYSTEM_SHEETS_JSON'
  },
  METADATA_KEYS: {
    SELLER_EMAIL: 'seller_email'
  },
  LOCK: {
    TIMEOUT_MS: 15000
  },
  MENU_TITLE: '📊 Leads',
  MENU_ITEM: '📌 Distribuir Leads',
  MENU_PERMISSOES: '🔐 Gerenciar Permissões',
  MENU_AUDITORIA: '🕵️ Auditoria dos Leads',
  MENU_VENDEDORES_TITLE: '👤 Vendedores',
  MENU_CADASTRO_VENDEDOR: '➕ Cadastrar Novo Vendedor',
  MENU_RENOMEAR_VENDEDOR: '✏️ Renomear Vendedor',
  MENU_REMOVER_VENDEDOR: '❌ Remover Vendedor',
  MENU_REATRIBUIR_VENDEDOR: '🔄 Reatribuir Leads (Vendedor Inativo)',
  DIALOG_TITLE: 'Distribuir Leads',
  DIALOG_WIDTH: 500,
  DIALOG_HEIGHT: 600,
  AUDIT_DIALOG_WIDTH: 900,
  AUDIT_DIALOG_HEIGHT: 700,
  HTML_FILES: {
    DISTRIBUICAO: 'dialogDistribuicao',
    AUDITORIA: 'dialogAuditoria',
    CADASTRO: 'dialogCadastroVendedor',
    RENOMEAR: 'dialogRenomearVendedor',
    REMOVER: 'dialogRemoverVendedor',
    REATRIBUIR: 'dialogReatribuirVendedor'
  },
  MAX_LEADS_POR_OPERACAO: 10000,
  BATCH_SIZE: 500,
  MENSAGENS: {
    ERRO_LOCK: 'Outra operação está alterando os leads agora. Tente novamente em alguns segundos.',
    ACESSO_NEGADO: 'Acesso negado: esta operação é restrita ao proprietário ou administradores configurados em Script Properties (ADMIN_EMAILS_JSON).'
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG };
}
