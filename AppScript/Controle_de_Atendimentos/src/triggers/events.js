/**
 * @OnlyCurrentDoc
 * Entry points globais e gatilhos do Sistema de Controle de Atendimentos.
 * Assinaturas públicas preservadas para compatibilidade com botões/gatilhos existentes.
 */

/**
 * Gatilho simples executado ao editar células da planilha.
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e
 * @returns {void}
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const sheet = e.range.getSheet();
    if (!sheet || sheet.getName() !== CONFIG.SHEETS.DADOS) return;

    const editedEndRow = e.range.getRow() + e.range.getNumRows() - 1;
    if (editedEndRow <= CONFIG.DADOS.LINHA_CABECALHO) return;

    LockUtils.tryWithScriptLock(() => DashboardService.refresh(true));
  } catch (error) {
    AppLogger.error('on_edit_failed', { error });
  }
}

/** Prepara aba Form para novo atendimento. */
function novoAtendimento() {
  AttendanceService.prepareNewForm();
}

/** Registra atendimento, atualiza dashboard e agenda notificação no calendário. */
function registrarAtendimento() {
  AttendanceService.register();
}

/**
 * Atualiza indicadores no Dashboard.
 * @param {boolean} [silencioso=false]
 */
function contarIndicadores(silencioso) {
  DashboardService.refresh(silencioso);
}

/**
 * Compatibilidade para chamada direta de criação de evento no calendário.
 */
function criarEventoCalendario(data, horaChegada, setor, nomeCliente, telefone, atendente, tipo) {
  const emailsMap = ConfigAdapter.getSectorEmailsMap();
  if (!Object.prototype.hasOwnProperty.call(emailsMap, setor)) {
    throw new Error(`Setor inválido: "${setor}".`);
  }
  const ss = SheetsAdapter.getActiveSpreadsheet();
  CalendarAdapter.createAttendanceEvent({
    data,
    horaChegada,
    setor,
    nomeCliente,
    telefone,
    atendente,
    tipo,
    emails: emailsMap[setor],
    timeZone: ss.getSpreadsheetTimeZone()
  });
}

/** Compatibilidade: obtém aba por nome. */
function obterAba(ss, nomeAba) {
  return SheetsAdapter.getSheetOrThrow(ss, nomeAba);
}

/** Compatibilidade: valida campo obrigatório. */
function validarCampoObrigatorio(valor) {
  return PureUtils.isFilled(valor);
}

/** Compatibilidade: obtém próximo ID inteiro seguro (sem fallback para 1 em erro). */
function obterProximoId(dados) {
  return AttendanceDomain.computeNextId(SheetsAdapter.readIdColumn(dados));
}
