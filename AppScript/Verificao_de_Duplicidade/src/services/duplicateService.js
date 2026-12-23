/**
 * Serviço de aplicação para verificação manual e em tempo real de duplicidades.
 */

const DuplicateService = Object.freeze({
  /**
   * Cria menu personalizado na interface da planilha.
   */
  buildMenu() {
    try {
      SpreadsheetApp.getUi()
        .createMenu(CONFIG.MENU_TITLE)
        .addItem(CONFIG.MENU_ITEM, CONFIG.MENU_FUNCTION)
        .addToUi();
    } catch (error) {
      ErrorHandler.handle(error, CONFIG.MENSAGENS.ERRO_INICIALIZACAO);
    }
  },

  /**
   * Varredura manual completa sob ScriptLock com leitura/escrita única de notas.
   */
  runManualScan() {
    const ui = SpreadsheetApp.getUi();
    try {
      const outcome = LockUtils.withScriptLock(() => {
        const sheet = SheetsAdapter.getActiveSheet();
        const data = SheetsAdapter.readColumnsAndNotes(sheet, CONFIG.LINHA_INICIAL);
        if (data.values.length === 0) {
          return { empty: true };
        }

        const result = DuplicateDomain.analyzeAndPlanNotes({
          values: data.values,
          owners: data.owners,
          existingNotes: data.existingNotes,
          startRow: CONFIG.LINHA_INICIAL,
          noteTemplate: CONFIG.MENSAGENS.NOTA_DUPLICADO,
          notePrefix: CONFIG.NOTE_PREFIX,
          defaultOwnerLabel: CONFIG.MENSAGENS.RESPONSAVEL_NAO_INFORMADO,
          normalizer: PureUtils.normalizeText
        });

        if (result.notesChanged) {
          SheetsAdapter.writeNotesBatch(sheet, CONFIG.LINHA_INICIAL, result.updatedNotes);
        }
        return { empty: false, result };
      });

      if (outcome.empty) {
        ui.alert('Informação', CONFIG.MENSAGENS.SEM_DADOS, ui.ButtonSet.OK);
        return;
      }

      const title = outcome.result.duplicates.length === 0
        ? CONFIG.MENSAGENS.TITULO_VERIFICACAO
        : CONFIG.MENSAGENS.TITULO_DUPLICADOS;
      const body = DuplicateDomain.formatManualSummary(
        outcome.result,
        CONFIG.MAX_ALERT_ITEMS,
        CONFIG.MENSAGENS
      );
      ui.alert(title, body, ui.ButtonSet.OK);
      AppLogger.info('manual_scan_completed', {
        duplicates: outcome.result.duplicates.length,
        totalProcessed: outcome.result.totalProcessed
      });
    } catch (error) {
      ErrorHandler.handle(error, CONFIG.MENSAGENS.ERRO_VERIFICACAO);
    }
  },

  /**
   * Processa edição simples ou colagem em bloco na coluna monitorada.
   * @param {GoogleAppsScript.Events.SheetsOnEdit} e
   */
  handleEditEvent(e) {
    if (!e || !e.range) return;
    const sheet = e.range.getSheet();
    if (!sheet) return;

    const startCol = e.range.getColumn();
    const endCol = startCol + e.range.getNumColumns() - 1;
    if (startCol > CONFIG.COLUNA_VALOR || endCol < CONFIG.COLUNA_VALOR) {
      return;
    }

    const editedStartRow = Math.max(CONFIG.LINHA_INICIAL, e.range.getRow());
    const editedEndRow = e.range.getRow() + e.range.getNumRows() - 1;
    if (editedEndRow < CONFIG.LINHA_INICIAL) {
      return;
    }

    LockUtils.tryWithScriptLock(() => {
      const data = SheetsAdapter.readColumnsAndNotes(sheet, CONFIG.LINHA_INICIAL);
      const evaluation = DuplicateDomain.evaluateEditedRows({
        allValues: data.values,
        allOwners: data.owners,
        existingNotes: data.existingNotes,
        startRow: CONFIG.LINHA_INICIAL,
        editedStartRow,
        editedEndRow,
        noteTemplate: CONFIG.MENSAGENS.NOTA_DUPLICADO,
        notePrefix: CONFIG.NOTE_PREFIX,
        defaultOwnerLabel: CONFIG.MENSAGENS.RESPONSAVEL_NAO_INFORMADO,
        normalizer: PureUtils.normalizeText
      });

      SheetsAdapter.applyNoteUpdates(sheet, evaluation.noteUpdates);
      notifyEditMatches_(sheet, evaluation.matches);
    });
  }
});

function notifyEditMatches_(sheet, matches) {
  if (!matches || matches.length === 0) return;

  if (matches.length === 1) {
    const match = matches[0];
    const message =
      `O valor digitado na linha ${match.linhaEditada} já existe na linha ${match.linhaOriginal}.\n` +
      `Responsável original: ${match.responsavelOriginal}.\n\n` +
      `O valor foi mantido, mas marcado com nota visual.`;
    try {
      SpreadsheetApp.getUi().alert(
        CONFIG.MENSAGENS.TITULO_DUPLICADO_EDIT,
        message,
        SpreadsheetApp.getUi().ButtonSet.OK
      );
    } catch (uiError) {
      AppLogger.warn('on_edit_ui_unavailable', { error: uiError });
    }
    return;
  }

  try {
    sheet.getParent().toast(
      `${matches.length} valor(es) duplicado(s) detectado(s) e marcado(s) com nota na coluna D.`,
      CONFIG.MENSAGENS.TITULO_DUPLICADO_EDIT,
      8
    );
  } catch (toastError) {
    AppLogger.warn('on_edit_toast_unavailable', { error: toastError });
  }
}
