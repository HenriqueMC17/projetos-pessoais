/**
 * Tratamento centralizado de erros com correlationId e fallback headless.
 */

const ErrorHandler = Object.freeze({
  handle(error, customMessage, context) {
    const correlationId = PureUtils.createCorrelationId('REC');
    AppLogger.error('system_error', {
      correlationId,
      customMessage: customMessage || '',
      error: error instanceof Error ? error : new Error(String(error)),
      meta: context || {}
    });
    try {
      const ui = SpreadsheetApp.getUi();
      const details = error && error.message ? error.message : String(error);
      const body = customMessage
        ? `${customMessage}\n\nDetalhes: ${details}\nCódigo: ${correlationId}`
        : `${details}\n\nCódigo: ${correlationId}`;
      ui.alert('Atenção / Erro', body, ui.ButtonSet.OK);
    } catch (uiError) {
      AppLogger.warn('ui_alert_unavailable', { correlationId, error: uiError });
    }
    return correlationId;
  }
});
