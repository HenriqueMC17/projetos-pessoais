/**
 * Serviço de Dashboard do Sistema de Controle de Atendimentos.
 */

const DashboardService = Object.freeze({
  /**
   * Recalcula e grava indicadores em lote no Dashboard.
   * @param {boolean} [silent=false]
   * @returns {void}
   */
  refresh(silent) {
    let isSilent = silent === true;
    let ui = null;
    if (!isSilent) {
      ui = getUiSafe_();
      if (!ui) isSilent = true;
    }

    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      const dataSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEETS.DADOS);
      const dashboardSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEETS.DASHBOARD);

      const rows = SheetsAdapter.readAllAttendanceRows(dataSheet);
      if (rows.length === 0) {
        if (!isSilent && ui) {
          ui.alert('Informação', CONFIG.MENSAGENS.SEM_DADOS, ui.ButtonSet.OK);
        }
        return;
      }

      const counters = AttendanceDomain.buildDashboardCounters(
        rows,
        CONFIG.STATUS,
        CONFIG.DADOS.COLUNA_TIPO_INDEX,
        CONFIG.DADOS.COLUNA_STATUS_INDEX
      );
      SheetsAdapter.writeDashboardBatch(dashboardSheet, counters);
      AppLogger.info('dashboard_refreshed', { totalRegistros: counters.totalRegistros });

      if (!isSilent && ui) {
        ui.alert('Sucesso', CONFIG.MENSAGENS.SUCESSO_DASHBOARD, ui.ButtonSet.OK);
      }
    } catch (error) {
      if (isSilent) {
        AppLogger.error('dashboard_refresh_failed_silent', { error });
        return;
      }
      ErrorHandler.handle(error, CONFIG.MENSAGENS.ERRO_DASHBOARD);
    }
  }
});

function getUiSafe_() {
  try {
    return SpreadsheetApp.getUi();
  } catch (error) {
    AppLogger.warn('ui_context_unavailable', { error });
    return null;
  }
}
