/**
 * Adaptador Google Sheets com operações em lote, proteção incremental e metadados seguros.
 */

const SheetsAdapter = Object.freeze({
  getActiveSpreadsheet() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) throw new Error('Nenhuma planilha ativa encontrada.');
    return ss;
  },

  getSheet(ss, sheetName) {
    if (!ss || !sheetName) return null;
    return ss.getSheetByName(sheetName);
  },

  getSheetOrThrow(ss, sheetName) {
    const sheet = this.getSheet(ss, sheetName);
    if (!sheet) {
      throw new Error(`A planilha '${sheetName}' não foi encontrada.`);
    }
    return sheet;
  },

  listVendorSheets(ss) {
    const systemSheets = PropertiesAdapter.getSystemSheetsSet();
    return ss
      .getSheets()
      .filter((sheet) => !systemSheets.has(sheet.getName()))
      .map((sheet) => ({
        nome: sheet.getName(),
        nomeAba: sheet.getName(),
        visivel: !sheet.isSheetHidden()
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  },

  readSheetData(sheet, maxCols) {
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    if (lastRow <= 1 || lastCol === 0) {
      return { headers: [], rows: [] };
    }
    const colsToRead = maxCols ? Math.min(maxCols, lastCol) : lastCol;
    const allValues = sheet.getRange(1, 1, lastRow, colsToRead).getValues();
    return {
      headers: allValues[0],
      rows: allValues.slice(1)
    };
  },

  /**
   * Atualiza coluna em lote em uma única leitura + uma única escrita.
   * Aceita Map<number, *> ou objeto simples { linha: valor }.
   */
  updateColumnBatch(sheet, column, updatesMap, firstDataRow) {
    const isMap = updatesMap instanceof Map;
    const size = isMap ? updatesMap.size : Object.keys(updatesMap).length;
    if (size === 0) return;

    const lastRow = sheet.getLastRow();
    if (lastRow < firstDataRow) return;

    const numRows = lastRow - firstDataRow + 1;
    const range = sheet.getRange(firstDataRow, column, numRows, 1);
    const current = range.getValues();

    const next = current.map((row, idx) => {
      const realRow = firstDataRow + idx;
      if (isMap) {
        return updatesMap.has(realRow) ? [updatesMap.get(realRow)] : [row[0]];
      }
      return Object.prototype.hasOwnProperty.call(updatesMap, realRow)
        ? [updatesMap[realRow]]
        : [row[0]];
    });
    range.setValues(next);
  },

  readSellerEmailMetadata(sheet) {
    try {
      const entries = sheet.getDeveloperMetadata();
      const found = entries.find((m) => m.getKey() === CONFIG.METADATA_KEYS.SELLER_EMAIL);
      if (found && PureUtils.isValidEmail(found.getValue())) {
        return PureUtils.normalizeEmail(found.getValue());
      }
    } catch (error) {
      AppLogger.warn('metadata_read_failed', { sheetName: sheet.getName(), error });
    }
    return '';
  },

  applySheetProtection(ss, sheet, desiredEditors, description) {
    const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    const protection = protections.length > 0
      ? protections[0]
      : sheet.protect().setDescription(description);

    const ownerEmail = AuthAdapter.getOwnerEmailSafe(ss);
    const activeEmail = AuthAdapter.getActiveUserEmailSafe();
    const protectedEmails = new Set([ownerEmail, activeEmail].filter(Boolean));
    const currentEditors = protection.getEditors().map((user) => user.getEmail());

    const diff = LeadsDomain.diffProtectionEditors(currentEditors, desiredEditors, protectedEmails);
    const warnings = [];

    diff.toRemove.forEach((email) => {
      try {
        protection.removeEditor(email);
      } catch (err) {
        warnings.push(`Não foi possível remover ${email} de '${sheet.getName()}': ${err.message}`);
      }
    });

    diff.toAdd.forEach((email) => {
      try {
        protection.addEditor(email);
      } catch (err) {
        warnings.push(`Não foi possível adicionar ${email} em '${sheet.getName()}': ${err.message}`);
      }
    });

    protection.setUnprotectedRanges([]);
    return { updatedExisting: protections.length > 0, warnings };
  }
});
