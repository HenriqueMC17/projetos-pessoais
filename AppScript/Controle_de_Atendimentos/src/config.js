/**
 * Configurações imutáveis do Sistema de Controle de Atendimentos.
 * Zero segredos ou PII hardcoded: e-mails de setores e calendário vêm de ScriptProperties.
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
  APP_NAME: 'ControleDeAtendimentos',
  SHEETS: {
    FORM: 'Form',
    DADOS: 'Dados',
    DASHBOARD: 'Dashboard'
  },
  PROPERTIES: {
    SECTOR_EMAILS_JSON: 'EMAILS_POR_SETOR_JSON',
    CALENDAR_ID: 'CALENDAR_ID'
  },
  FORM: {
    LINHA_DADOS: 2,
    COLUNA_INICIAL: 1,
    COLUNA_FINAL: 13,
    DADOS_BASICOS_COUNT: 3,
    CAMPOS_OBRIGATORIOS: 7
  },
  DADOS: {
    LINHA_CABECALHO: 1,
    COLUNA_ID: 4,
    COLUNA_TIPO_INDEX: 5,
    COLUNA_STATUS_INDEX: 6,
    TOTAL_COLUNAS: 13
  },
  DASHBOARD: {
    LINHA_INICIAL: 2,
    COLUNA_STATUS: 2,
    COLUNA_TIPO: 5,
    COLUNA_QUANTIDADE: 6,
    RANGE_TIPOS_MIN_END_ROW: 100
  },
  LOCK: {
    TIMEOUT_MS: 10000,
    EDIT_TIMEOUT_MS: 1500
  },
  IDEMPOTENCY: {
    CACHE_PREFIX: 'att_idem_',
    TTL_SECONDS: 120
  },
  RETRY: {
    MAX_ATTEMPTS: 3,
    BASE_DELAY_MS: 400,
    MAX_DELAY_MS: 4000
  },
  STATUS: {
    EM_ESPERA: 'Em Espera',
    EM_ATENDIMENTO: 'Em Atendimento',
    FINALIZADO: 'Finalizado'
  },
  CALENDAR: {
    DEFAULT_CALENDAR_ID: 'primary',
    DURACAO_MINUTOS: 30,
    FORMATO_DATA: 'yyyy-MM-dd',
    FORMATO_HORA: 'HH:mm:ss'
  },
  MENSAGENS: {
    FORM_PRONTO: 'Formulário pronto para novo atendimento.',
    CAMPOS_OBRIGATORIOS: 'Por favor, preencha todos os campos obrigatórios até "Hora de Chegada".',
    DADOS_BASICOS_OBRIGATORIOS: 'Data e Nome do Cliente são obrigatórios.',
    REGISTRO_DUPLICADO: 'Este atendimento parece ter sido enviado há instantes. Aguarde antes de reenviar.',
    REGISTRO_SALVO: 'Registro salvo, mas notificação cancelada.',
    SETOR_INVALIDO: 'Setor inválido. Registro salvo, mas notificação não enviada.',
    DATA_INVALIDA: 'Data ou Hora de Chegada inválidas. Registro salvo, mas evento não foi criado.',
    SUCESSO_REGISTRO: '✅ Atendimento registrado e notificação enviada com sucesso!',
    SEM_DADOS: 'Nenhum dado registrado para atualizar o dashboard.',
    SUCESSO_DASHBOARD: '✅ Dashboard atualizado com sucesso!',
    ERRO_SHEET: 'Erro: Não foi possível acessar a aba "{aba}".',
    ERRO_LOCK: 'Outro atendimento está sendo salvo agora. Tente novamente em alguns segundos.',
    ERRO_REGISTRO: 'Erro ao registrar atendimento. Verifique os logs com o código de referência.',
    ERRO_CALENDARIO: 'Registro salvo, mas houve erro ao criar o evento no calendário.',
    ERRO_DASHBOARD: 'Erro ao atualizar dashboard. Verifique os logs com o código de referência.',
    ERRO_CONFIG_SETORES: 'Configuração EMAILS_POR_SETOR_JSON ausente ou inválida em Script Properties.'
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG };
}
