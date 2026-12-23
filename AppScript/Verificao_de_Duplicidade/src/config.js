/**
 * Configurações imutáveis do Sistema de Verificação de Duplicidade.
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
  APP_NAME: 'VerificacaoDeDuplicidade',
  MENU_TITLE: 'Utilitários',
  MENU_ITEM: 'Verificar Duplicados',
  MENU_FUNCTION: 'verificarDuplicadosManual',
  COLUNA_VALOR: 4,
  COLUNA_RESPONSAVEL: 3,
  LINHA_INICIAL: 2,
  MAX_ALERT_ITEMS: 30,
  LOCK: {
    TIMEOUT_MS: 8000,
    EDIT_TIMEOUT_MS: 2500
  },
  CORES: {
    DUPLICADO_MANUAL: '#f4cccc',
    DUPLICADO_EDIT: '#fff2cc'
  },
  NOTE_PREFIX: 'Duplicado de linha',
  MENSAGENS: {
    ERRO_SHEET: 'Erro: Não foi possível acessar a planilha ativa.',
    ERRO_VERIFICACAO: 'Erro ao verificar duplicados. Verifique os logs com o código de referência.',
    ERRO_LOCK: 'Outra verificação está em execução. Tente novamente em alguns segundos.',
    SEM_DUPLICADOS: 'Nenhum valor duplicado foi encontrado na coluna D.',
    RESPONSAVEL_NAO_INFORMADO: '(responsável não informado)',
    TITULO_DUPLICADOS: 'Atenção: valores duplicados encontrados',
    TITULO_DUPLICADO_EDIT: 'Aviso: Valor duplicado detectado',
    NOTA_DUPLICADO: 'Duplicado de linha {linha}.',
    ERRO_INICIALIZACAO: 'Erro ao inicializar o sistema de verificação de duplicidade.',
    SEM_DADOS: 'Nenhum dado encontrado para verificação.',
    TITULO_VERIFICACAO: 'Verificação Concluída'
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG };
}
