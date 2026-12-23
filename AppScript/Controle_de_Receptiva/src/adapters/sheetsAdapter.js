/**
 * Adaptador Google Sheets para geração e formatação de tabelas em lote.
 */

const SheetsAdapter = Object.freeze({
  getActiveSpreadsheet() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) throw new Error('Nenhuma planilha ativa encontrada.');
    return ss;
  },

  getOrCreateSheet(ss, sheetName) {
    if (!ss) throw new Error('Planilha não fornecida.');
    if (!sheetName || String(sheetName).trim() === '') {
      throw new Error('Nome da aba não pode estar vazio.');
    }
    const existing = ss.getSheetByName(sheetName);
    if (existing) return existing;
    const created = ss.insertSheet(sheetName);
    AppLogger.info('sheet_created', { sheetName });
    return created;
  },

  configureSheetHeader(sheet, month, year) {
    if (!sheet) throw new Error('Aba não fornecida.');
    if (!Number.isInteger(month) || !Number.isInteger(year) || month < 1 || month > 12) {
      throw new Error('Mês ou ano inválido.');
    }

    sheet.clearContents();
    sheet.clearFormats();
    sheet.setRowHeights(CONFIG.TITLE_ROW, 1, CONFIG.HEADER_HEIGHT);

    const title = `${MESES[month - 1]} ${year}`;
    sheet
      .getRange(CONFIG.TITLE_ROW, 1, 1, CONFIG.TITLE_COLUMNS)
      .merge()
      .setValue(title)
      .setFontSize(CONFIG.FONT_SIZES.TITLE)
      .setFontWeight('bold')
      .setFontColor(CONFIG.COLORS.TEXT_DARK)
      .setBackground(CONFIG.COLORS.HEADER)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
  },

  writeTableGrid(sheet, grid) {
    if (grid.totalRows === 0 || grid.totalCols === 0) return;
    const range = sheet.getRange(CONFIG.START_ROW, 1, grid.totalRows, grid.totalCols);
    range.setValues(grid.values);
    range.setBackgrounds(grid.backgrounds);
    range.setFontWeights(grid.fontWeights);
    range.setFontSizes(grid.fontSizes);
    range.setHorizontalAlignments(grid.horizontalAlignments);
    range.setVerticalAlignments(grid.verticalAlignments);

    for (let i = 0; i < grid.tableCoords.length; i++) {
      const coord = grid.tableCoords[i];
      try {
        sheet.getRange(coord.row, coord.col, 1, coord.width).merge();
        sheet.getRange(coord.row, coord.col, coord.height, coord.width).setBorder(
          true, true, true, true, true, true,
          CONFIG.COLORS.BORDER,
          SpreadsheetApp.BorderStyle.SOLID
        );
      } catch (layoutErr) {
        AppLogger.warn('table_layout_failed', { label: coord.label, error: layoutErr });
      }
    }
  },

  addActionButton(sheet) {
    if (!sheet) return;
    try {
      clearPreviousButtons_(sheet);
      const buttonCol = Math.max(sheet.getLastColumn(), CONFIG.TITLE_COLUMNS) + CONFIG.BUTTON.OFFSET_COL;
      const cell = sheet.getRange(CONFIG.BUTTON.ROW, buttonCol);
      cell
        .setValue(CONFIG.BUTTON_TEXT)
        .setBackground(CONFIG.COLORS.BUTTON)
        .setFontColor(CONFIG.COLORS.TEXT_WHITE)
        .setFontSize(CONFIG.BUTTON.FONT_SIZE)
        .setFontWeight('bold')
        .setHorizontalAlignment('center')
        .setVerticalAlignment('middle')
        .setBorder(
          true, true, true, true, false, false,
          CONFIG.COLORS.BUTTON_BORDER,
          SpreadsheetApp.BorderStyle.SOLID_MEDIUM
        );

      // setColumnWidth no Google Apps Script recebe pixels diretamente.
      sheet.setColumnWidth(buttonCol, CONFIG.BUTTON.WIDTH_PX);
      cell.setNote(buildButtonNote_());
    } catch (error) {
      AppLogger.warn('action_button_failed', { error });
    }
  }
});

function clearPreviousButtons_(sheet) {
  sheet.getDrawings().forEach((drawing) => {
    try {
      drawing.remove();
    } catch (err) {
      AppLogger.warn('drawing_remove_failed', { error: err });
    }
  });

  const lastCol = sheet.getLastColumn();
  if (lastCol <= 0) return;

  const rowRange = sheet.getRange(CONFIG.BUTTON.ROW, 1, 1, lastCol);
  const rowValues = rowRange.getValues()[0];
  const rowBgs = rowRange.getBackgrounds()[0];

  rowValues.forEach((value, idx) => {
    if (value === CONFIG.BUTTON_TEXT && rowBgs[idx] === CONFIG.COLORS.BUTTON) {
      const target = sheet.getRange(CONFIG.BUTTON.ROW, idx + 1);
      target.clearContent();
      target.clearFormat();
    }
  });
}

function buildButtonNote_() {
  const isAvailable = typeof gerarTabelasComPrompt === 'function';
  return [
    '🔘 BOTÃO PARA GERAR TABELAS',
    '',
    `Status: ${isAvailable ? '✓ FUNÇÃO DISPONÍVEL' : '✗ FUNÇÃO NÃO ENCONTRADA'}`,
    '',
    'Para associar uma imagem/desenho clicável:',
    '1. Inserir > Desenho ou Imagem nesta célula',
    '2. Clique com o botão direito > Atribuir script',
    '3. Digite: gerarTabelasComPrompt (ou gerarTabelas)',
    '',
    `OU use o menu "${CONFIG.MENU_TITLE}" > "${CONFIG.MENU_ITEM}".`
  ].join('\n');
}
