/**
 * Adaptador Google Sheets com leituras e escritas em lote.
 */

const SheetsAdapter = Object.freeze({
  /**
   * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
   */
  getActiveSpreadsheet() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      throw new Error('Nenhuma planilha ativa encontrada.');
    }
    return ss;
  },

  /**
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
   * @param {string} sheetName
   * @returns {GoogleAppsScript.Spreadsheet.Sheet}
   */
  getSheetOrThrow(ss, sheetName) {
    if (!ss) {
      throw new Error('Planilha não fornecida.');
    }
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      throw new Error(CONFIG.MENSAGENS.ERRO_SHEET.replace('{aba}', sheetName));
    }
    return sheet;
  },

  /**
   * @param {GoogleAppsScript.Spreadsheet.Sheet} formSheet
   * @returns {{ dadosBasicos: Array<*>, valoresForm: Array<*> }}
   */
  readFormData(formSheet) {
    const allValues = formSheet.getRange(
      CONFIG.FORM.LINHA_DADOS,
      CONFIG.FORM.COLUNA_INICIAL,
      1,
      CONFIG.FORM.COLUNA_FINAL
    ).getValues()[0];

    const splitIndex = CONFIG.FORM.DADOS_BASICOS_COUNT;
    return {
      dadosBasicos: allValues.slice(0, splitIndex),
      valoresForm: allValues.slice(splitIndex)
    };
  },

  /**
   * @param {GoogleAppsScript.Spreadsheet.Sheet} formSheet
   * @returns {void}
   */
  clearFormData(formSheet) {
    formSheet.getRange(
      CONFIG.FORM.LINHA_DADOS,
      CONFIG.FORM.COLUNA_INICIAL,
      1,
      CONFIG.FORM.COLUNA_FINAL
    ).clearContent();
  },

  /**
   * Lê todos os IDs da coluna de ID em uma única chamada.
   * @param {GoogleAppsScript.Spreadsheet.Sheet} dataSheet
   * @returns {Array<Array<*>>}
   */
  readIdColumn(dataSheet) {
    const lastRow = dataSheet.getLastRow();
    const firstDataRow = CONFIG.DADOS.LINHA_CABECALHO + 1;
    if (lastRow < firstDataRow) {
      return [];
    }
    return dataSheet
      .getRange(firstDataRow, CONFIG.DADOS.COLUNA_ID, lastRow - CONFIG.DADOS.LINHA_CABECALHO, 1)
      .getValues();
  },

  /**
   * Lê todos os registros da aba Dados em uma única chamada.
   * @param {GoogleAppsScript.Spreadsheet.Sheet} dataSheet
   * @returns {Array<Array<*>>}
   */
  readAllAttendanceRows(dataSheet) {
    const lastRow = dataSheet.getLastRow();
    const firstDataRow = CONFIG.DADOS.LINHA_CABECALHO + 1;
    if (lastRow < firstDataRow) {
      return [];
    }
    return dataSheet
      .getRange(firstDataRow, 1, lastRow - CONFIG.DADOS.LINHA_CABECALHO, CONFIG.DADOS.TOTAL_COLUNAS)
      .getValues();
  },

  /**
   * Anexa linha preservando contrato existente de colunas [data, telefone, nome, id, ...valoresForm].
   * @param {GoogleAppsScript.Spreadsheet.Sheet} dataSheet
   * @param {Array<*>} rowValues
   * @returns {void}
   */
  appendAttendanceRow(dataSheet, rowValues) {
    dataSheet.appendRow(rowValues);
  },

  /**
   * Atualiza status e tipos do dashboard em lote (mínimo de chamadas RPC).
   * @param {GoogleAppsScript.Spreadsheet.Sheet} dashboardSheet
   * @param {{ statusRows: Array<Array<number>>, tipoRows: Array<Array<*>> }} counters
   * @returns {void}
   */
  writeDashboardBatch(dashboardSheet, counters) {
    const startRow = CONFIG.DASHBOARD.LINHA_INICIAL;

    dashboardSheet
      .getRange(startRow, CONFIG.DASHBOARD.COLUNA_STATUS, counters.statusRows.length, 1)
      .setValues(counters.statusRows);

    const lastRow = dashboardSheet.getLastRow();
    const clearEndRow = Math.max(
      CONFIG.DASHBOARD.RANGE_TIPOS_MIN_END_ROW,
      lastRow,
      startRow + counters.tipoRows.length - 1
    );
    dashboardSheet
      .getRange(startRow, CONFIG.DASHBOARD.COLUNA_TIPO, clearEndRow - startRow + 1, 2)
      .clearContent();

    if (counters.tipoRows.length > 0) {
      dashboardSheet
        .getRange(startRow, CONFIG.DASHBOARD.COLUNA_TIPO, counters.tipoRows.length, 2)
        .setValues(counters.tipoRows);
    }
  }
});
