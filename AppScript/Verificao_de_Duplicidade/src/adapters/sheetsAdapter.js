/**
 * Adaptador Google Sheets para leitura e escrita em lote de valores e notas.
 * Preserva intencionalmente a cor de fundo das células (marcação exclusiva por notas).
 */

const SheetsAdapter = Object.freeze({
  getActiveSheet() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) throw new Error('Nenhuma planilha ativa encontrada.');
    const sheet = ss.getActiveSheet();
    if (!sheet) throw new Error('Nenhuma aba ativa encontrada.');
    return sheet;
  },

  /**
   * Lê valores das colunas configuradas (mesmo não adjacentes) e notas da coluna de valor em 2 chamadas.
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
   * @param {number} startRow
   * @returns {{ values: Array<*>, owners: Array<*>, existingNotes: Array<string> }}
   */
  readColumnsAndNotes(sheet, startRow) {
    if (!sheet || !startRow || startRow < 1) {
      throw new Error('Parâmetros inválidos para obter valores.');
    }
    const lastRow = sheet.getLastRow();
    if (lastRow < startRow) {
      return { values: [], owners: [], existingNotes: [] };
    }

    const numRows = lastRow - startRow + 1;
    const minCol = Math.min(CONFIG.COLUNA_RESPONSAVEL, CONFIG.COLUNA_VALOR);
    const maxCol = Math.max(CONFIG.COLUNA_RESPONSAVEL, CONFIG.COLUNA_VALOR);
    const spanCols = maxCol - minCol + 1;

    const grid = sheet.getRange(startRow, minCol, numRows, spanCols).getValues();
    const ownerOffset = CONFIG.COLUNA_RESPONSAVEL - minCol;
    const valueOffset = CONFIG.COLUNA_VALOR - minCol;

    const owners = grid.map((row) => row[ownerOffset]);
    const values = grid.map((row) => row[valueOffset]);
    const existingNotes = sheet
      .getRange(startRow, CONFIG.COLUNA_VALOR, numRows, 1)
      .getNotes()
      .map((row) => row[0] || '');

    return { values, owners, existingNotes };
  },

  /**
   * Escreve notas em lote em toda a faixa de dados (operação única).
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
   * @param {number} startRow
   * @param {Array<Array<string>>} notesMatrix
   */
  writeNotesBatch(sheet, startRow, notesMatrix) {
    if (!notesMatrix || notesMatrix.length === 0) return;
    sheet.getRange(startRow, CONFIG.COLUNA_VALOR, notesMatrix.length, 1).setNotes(notesMatrix);
  },

  /**
   * Aplica somente notas alteradas (evita reescrever a coluna inteira em edições simples).
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
   * @param {Array<{ row: number, note: string }>} updates
   */
  applyNoteUpdates(sheet, updates) {
    if (!updates || updates.length === 0) return;
    const sorted = updates.slice().sort((a, b) => a.row - b.row);

    // Se houver muitos updates esparsos ou bloco contíguo, escreve em lote mínimo.
    const minRow = sorted[0].row;
    const maxRow = sorted[sorted.length - 1].row;
    if (sorted.length === 1) {
      const cell = sheet.getRange(sorted[0].row, CONFIG.COLUNA_VALOR);
      if (sorted[0].note) cell.setNote(sorted[0].note);
      else cell.clearNote();
      return;
    }

    const range = sheet.getRange(minRow, CONFIG.COLUNA_VALOR, maxRow - minRow + 1, 1);
    const notes = range.getNotes();
    sorted.forEach((upd) => {
      notes[upd.row - minRow][0] = upd.note;
    });
    range.setNotes(notes);
  }
});
