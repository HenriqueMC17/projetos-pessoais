/**
 * Tratamento centralizado de erros com ID de correlação e fallback headless.
 */

const ErrorHandler = Object.freeze({
  /**
   * Registra o erro estruturado e exibe alerta seguro na UI quando disponível.
   * @param {Error} error - Exceção capturada.
   * @param {string} [customMessage] - Mensagem amigável para o usuário.
   * @param {Object} [context] - Metadados adicionais sem PII sensível.
   * @returns {string} Código de correlação gerado.
   */
  handle(error, customMessage, context) {
    const correlationId = PureUtils.createCorrelationId('ATT');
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
