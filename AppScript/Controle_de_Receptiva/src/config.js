/**
 * Configurações imutáveis do Sistema de Controle de Receptivas.
 * URLs e listas padrão podem ser sobrescritas via ScriptProperties/DocumentProperties.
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
  APP_NAME: 'ControleDeReceptiva',
  SHEET_NAME: 'CONTROLE DE RECEPTIVAS',
  MENU_TITLE: '📊 Gerar Tabelas',
  MENU_ITEM: 'Gerar Tabelas',
  BUTTON_TEXT: '▶ Gerar Tabelas',
  PROPERTIES: {
    HOLIDAYS_API_URL: 'HOLIDAYS_API_URL',
    VENDEDORAS_CUSTOM: 'VENDEDORAS_CUSTOM',
    VENDEDORAS_PADRAO_JSON: 'VENDEDORAS_PADRAO_JSON'
  },
  DEFAULT_VENDEDORAS: [
    'ROBSON', 'NATALIA', 'FRANCINE', 'JOSE',
    'KARINA', 'THATIELLE', 'GIOVANNA', 'THAYNA'
  ],
  DEFAULT_HOLIDAYS_API_URL: 'https://rodriguesfas.github.io/holidays/national.json',
  COLUMNS_PER_ROW: 5,
  COLUMN_SPACING: 4,
  HEADER_HEIGHT: 30,
  TITLE_ROW: 1,
  START_ROW: 3,
  TITLE_COLUMNS: 30,
  TABLE_COLUMNS: 3,
  MIN_YEAR: 1900,
  MAX_YEAR: 2100,
  MIN_MONTH: 1,
  MAX_MONTH: 12,
  MAX_PROMPT_ATTEMPTS: 5,
  CACHE: {
    HOLIDAY_PREFIX: 'feriados_iso_',
    HOLIDAY_TTL_SECONDS: 21600,
    MAX_VALUE_BYTES: 90000
  },
  LOCK: {
    TIMEOUT_MS: 10000
  },
  RETRY: {
    MAX_ATTEMPTS: 3,
    BASE_DELAY_MS: 400,
    MAX_DELAY_MS: 4000
  },
  COLORS: {
    HEADER: '#D9CCE3',
    BUTTON: '#8E7CC3',
    BUTTON_BORDER: '#5F497A',
    TEXT_DARK: '#3c3c3c',
    TEXT_WHITE: '#FFFFFF',
    BORDER: '#CCCCCC'
  },
  BUTTON: {
    WIDTH_PX: 180,
    ROW: 1,
    OFFSET_COL: 1,
    FONT_SIZE: 14
  },
  FONT_SIZES: {
    TITLE: 16,
    HEADER: 11,
    NORMAL: 10
  },
  DOMINGO: 0
});

const CABECALHOS = Object.freeze(['VENDEDORA', 'QUANTIDADE', 'FECHOU']);

const MESES = Object.freeze([
  'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
  'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
]);

const MENSAGENS = Object.freeze({
  ERRO_INICIALIZACAO: 'Erro ao inicializar o sistema. Verifique os logs para mais detalhes.',
  ERRO_GERAR_TABELAS: 'Ocorreu um erro ao gerar as tabelas. Verifique os logs para mais detalhes.',
  ERRO_LOCK: 'Outra operação está em andamento. Tente novamente em alguns segundos.',
  SUCESSO_GERACAO: 'Tabelas geradas com sucesso para {mes} de {ano}!',
  MES_INVALIDO: 'Mês inválido. Digite um número entre 1 e 12.',
  ANO_INVALIDO: 'Ano inválido. Digite um ano válido (ex: 2026).',
  PROMPT_MES: 'Digite o número do mês (1 a 12):',
  PROMPT_ANO: 'Digite o ano (ex: 2026):',
  ERRO_FERIADOS: 'Aviso: Não foi possível obter a lista de feriados. Continuando sem excluir feriados.',
  ERRO_VAZIO: 'Nenhuma vendedora configurada no sistema.',
  ERRO_SELECAO_VENDEDORAS: 'Nenhuma vendedora selecionada. Selecione pelo menos uma vendedora.',
  ERRO_SELECAO_INVALIDA: 'Seleção inválida. Digite números separados por vírgula (ex: 1,2,3).',
  ERRO_TENTATIVAS: 'Limite de tentativas inválidas atingido. Operação cancelada.',
  PROMPT_CONTINUAR: 'Deseja gerar mais tabelas?'
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG, CABECALHOS, MESES, MENSAGENS };
}
