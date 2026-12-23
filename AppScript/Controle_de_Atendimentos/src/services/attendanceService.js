/**
 * Serviço de Formulário e Registro de Atendimentos com LockService e idempotência.
 */

const AttendanceService = Object.freeze({
  /**
   * Limpa o formulário e avisa o atendente.
   * @returns {void}
   */
  prepareNewForm() {
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      const formSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEETS.FORM);
      SheetsAdapter.clearFormData(formSheet);
      SpreadsheetApp.flush();
      SpreadsheetApp.getUi().alert('Formulário', CONFIG.MENSAGENS.FORM_PRONTO, SpreadsheetApp.getUi().ButtonSet.OK);
    } catch (error) {
      ErrorHandler.handle(error, 'Erro ao preparar formulário');
    }
  },

  /**
   * Registra atendimento sob LockService (liberado antes de prompts de UI),
   * atualiza dashboard em lote e opcionalmente cria evento no Google Calendar.
   * @returns {void}
   */
  register() {
    const ui = SpreadsheetApp.getUi();
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      const formSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEETS.FORM);
      const dataSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEETS.DADOS);
      const { dadosBasicos, valoresForm } = SheetsAdapter.readFormData(formSheet);

      const validation = AttendanceDomain.validateFormPayload(valoresForm, dadosBasicos, CONFIG);
      if (!validation.valid) {
        ui.alert('Validação', validation.message, ui.ButtonSet.OK);
        return;
      }

      const idempotencyKey = CacheAdapter.computeIdempotencyKey(
        AttendanceDomain.buildIdempotencySource(dadosBasicos, valoresForm)
      );

      // Lock estritamente sobre leitura de ID + verificação de idempotência + append + dashboard
      const persistResult = LockUtils.withScriptLock(() => {
        if (CacheAdapter.hasRecentSubmission(idempotencyKey)) {
          return { duplicate: true, nextId: null };
        }
        const [data, telefone, nomeCliente] = dadosBasicos;
        const nextId = AttendanceDomain.computeNextId(SheetsAdapter.readIdColumn(dataSheet));
        SheetsAdapter.appendAttendanceRow(dataSheet, [data, telefone, nomeCliente, nextId, ...valoresForm]);
        CacheAdapter.markSubmitted(idempotencyKey);
        DashboardService.refresh(true);
        return { duplicate: false, nextId };
      });

      if (persistResult.duplicate) {
        ui.alert('Aviso', CONFIG.MENSAGENS.REGISTRO_DUPLICADO, ui.ButtonSet.OK);
        return;
      }

      const notification = notifySectorCalendar_(ss, dadosBasicos, valoresForm, ui);
      showRegistrationResult_(ui, notification);

      SheetsAdapter.clearFormData(formSheet);
      SpreadsheetApp.flush();
      AppLogger.info('attendance_registered', { id: persistResult.nextId, notified: notification.sucesso });
    } catch (error) {
      ErrorHandler.handle(error, CONFIG.MENSAGENS.ERRO_REGISTRO);
    }
  }
});

function notifySectorCalendar_(ss, dadosBasicos, valoresForm, ui) {
  let sectorEmailsMap;
  try {
    sectorEmailsMap = ConfigAdapter.getSectorEmailsMap();
  } catch (error) {
    AppLogger.error('sector_config_error', { error });
    return { sucesso: false, mensagem: CONFIG.MENSAGENS.ERRO_CONFIG_SETORES };
  }

  const setor = promptSector_(ui, sectorEmailsMap);
  if (!setor) {
    return { sucesso: false, mensagem: CONFIG.MENSAGENS.REGISTRO_SALVO };
  }

  const [data, telefone, nomeCliente] = dadosBasicos;
  const [atendente, , tipo, , , , horaChegada] = valoresForm;
  if (!AttendanceDomain.isFilled(data) || !AttendanceDomain.isFilled(horaChegada)) {
    return { sucesso: false, mensagem: CONFIG.MENSAGENS.DATA_INVALIDA };
  }

  try {
    CalendarAdapter.createAttendanceEvent({
      data,
      horaChegada,
      setor,
      nomeCliente,
      telefone,
      atendente,
      tipo,
      emails: sectorEmailsMap[setor],
      timeZone: ss.getSpreadsheetTimeZone()
    });
    return { sucesso: true, mensagem: '' };
  } catch (error) {
    AppLogger.error('calendar_notification_failed', { setor, error });
    return { sucesso: false, mensagem: CONFIG.MENSAGENS.ERRO_CALENDARIO };
  }
}

function promptSector_(ui, sectorEmailsMap) {
  const sectors = Object.keys(sectorEmailsMap);
  const response = ui.prompt(
    'Selecione o setor para receber a notificação',
    `Digite exatamente um dos seguintes setores:\n\n${sectors.join('\n')}`,
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) {
    return null;
  }
  const chosen = response.getResponseText().trim();
  if (!Object.prototype.hasOwnProperty.call(sectorEmailsMap, chosen)) {
    ui.alert(
      'Setor Inválido',
      `${CONFIG.MENSAGENS.SETOR_INVALIDO}\n\nSetores disponíveis:\n${sectors.join('\n')}`,
      ui.ButtonSet.OK
    );
    return null;
  }
  return chosen;
}

function showRegistrationResult_(ui, result) {
  if (result.sucesso) {
    ui.alert('Sucesso', CONFIG.MENSAGENS.SUCESSO_REGISTRO, ui.ButtonSet.OK);
    return;
  }
  ui.alert('Aviso', result.mensagem, ui.ButtonSet.OK);
}
