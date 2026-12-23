/**
 * @OnlyCurrentDoc
 * Entry points globais e gatilhos do Sistema de Verificação de Duplicidade.
 * Contratos públicos preservados para menus, botões e gatilhos existentes.
 */

function onOpen() {
  DuplicateService.buildMenu();
}

function onEdit(e) {
  try {
    DuplicateService.handleEditEvent(e);
  } catch (error) {
    AppLogger.error('on_edit_failed', { error });
  }
}

function verificarDuplicadosManual() {
  DuplicateService.runManualScan();
}

function verificarDuplicadoEmTempoReal(sheet, linhaEditada, valorEditado) {
  if (!sheet || !linhaEditada || linhaEditada < CONFIG.LINHA_INICIAL) return;
  if (PureUtils.normalizeText(valorEditado) === '') return;

  LockUtils.tryWithScriptLock(() => {
    const data = SheetsAdapter.readColumnsAndNotes(sheet, CONFIG.LINHA_INICIAL);
    const evaluation = DuplicateDomain.evaluateEditedRows({
      allValues: data.values,
      allOwners: data.owners,
      existingNotes: data.existingNotes,
      startRow: CONFIG.LINHA_INICIAL,
      editedStartRow: linhaEditada,
      editedEndRow: linhaEditada,
      noteTemplate: CONFIG.MENSAGENS.NOTA_DUPLICADO,
      notePrefix: CONFIG.NOTE_PREFIX,
      defaultOwnerLabel: CONFIG.MENSAGENS.RESPONSAVEL_NAO_INFORMADO,
      normalizer: PureUtils.normalizeText
    });
    SheetsAdapter.applyNoteUpdates(sheet, evaluation.noteUpdates);
    notifyEditMatches_(sheet, evaluation.matches);
  });
}

function normalizarTexto(texto) {
  return PureUtils.normalizeText(texto);
}
