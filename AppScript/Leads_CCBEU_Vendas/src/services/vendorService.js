/**
 * Serviço CRUD de vendedores com RBAC Fail-Closed, proteção de abas de sistema e LockService.
 */

const VendorService = Object.freeze({
  listAvailable() {
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      return SheetsAdapter.listVendorSheets(ss);
    } catch (error) {
      AppLogger.error('list_vendors_failed', { error });
      return [];
    }
  },

  openDialog(htmlKey, title, width, height) {
    try {
      const html = HtmlService.createHtmlOutputFromFile(htmlKey)
        .setWidth(width)
        .setHeight(height);
      SpreadsheetApp.getUi().showModalDialog(html, title);
    } catch (error) {
      ErrorHandler.handle(error, `Erro ao abrir modal: ${title}`);
    }
  },

  register(name, email) {
    const cleanName = PureUtils.sanitizeSheetName(name);
    if (!PureUtils.isValidEmail(email)) {
      throw new Error('E-mail inválido.');
    }
    const cleanEmail = PureUtils.normalizeEmail(email);

    return LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      AuthAdapter.assertAdmin(ss, 'cadastrarVendedor');
      assertNotSystemSheet_(cleanName);

      if (SheetsAdapter.getSheet(ss, cleanName)) {
        throw new Error(`Já existe uma aba com o nome '${cleanName}'. Escolha outro nome.`);
      }

      const newSheet = ss.insertSheet(cleanName);
      newSheet.addDeveloperMetadata(CONFIG.METADATA_KEYS.SELLER_EMAIL, cleanEmail);

      const spec = CONFIG.SELLER_SHEET;
      const headerRange = newSheet.getRange(1, 1, 1, spec.HEADERS.length);
      headerRange
        .setValues([spec.HEADERS])
        .setBackground(spec.HEADER_BG)
        .setFontColor(spec.HEADER_FG)
        .setFontWeight('bold')
        .setFontSize(spec.HEADER_FONT_SIZE)
        .setHorizontalAlignment('center')
        .setVerticalAlignment('middle')
        .setWrap(true);
      newSheet.setFrozenRows(1);
      newSheet.autoResizeColumns(1, spec.HEADERS.length);
      newSheet.setRowHeight(1, spec.HEADER_HEIGHT_PX);

      const admins = Array.from(PropertiesAdapter.getAdminEmailsSet());
      const ownerEmail = AuthAdapter.getOwnerEmailSafe(ss);
      const desiredEditors = [cleanEmail, ...admins, ownerEmail].filter(PureUtils.isValidEmail);
      const protectionOutcome = SheetsAdapter.applySheetProtection(
        ss,
        newSheet,
        desiredEditors,
        `Proteção automática - ${cleanName}`
      );

      AppLogger.info('vendor_registered', { vendor: cleanName, warnings: protectionOutcome.warnings.length });
      const warningSuffix = protectionOutcome.warnings.length > 0
        ? `\n\nAvisos de permissão:\n- ${protectionOutcome.warnings.join('\n- ')}`
        : '';
      return `Vendedor cadastrado com sucesso!\n\nA aba '${cleanName}' foi criada e está visível.${warningSuffix}`;
    });
  },

  rename(oldName, newName) {
    const cleanOld = PureUtils.sanitizeSheetName(oldName);
    const cleanNew = PureUtils.sanitizeSheetName(newName);

    return LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      AuthAdapter.assertAdmin(ss, 'renomearVendedor');
      assertNotSystemSheet_(cleanOld);
      assertNotSystemSheet_(cleanNew);

      const sheet = SheetsAdapter.getSheet(ss, cleanOld);
      if (!sheet) throw new Error(`Aba do vendedor '${cleanOld}' não encontrada.`);

      const conflict = SheetsAdapter.getSheet(ss, cleanNew);
      if (conflict && conflict.getName() !== cleanOld) {
        throw new Error(`Já existe uma aba com o nome '${cleanNew}'.`);
      }

      replaceOwnerReferences_(ss, cleanOld, cleanNew);
      sheet.setName(cleanNew);
      SpreadsheetApp.flush();

      AppLogger.info('vendor_renamed', { from: cleanOld, to: cleanNew });
      return 'Vendedor renomeado com sucesso.\n\nA listagem de distribuição será atualizada automaticamente.';
    });
  },

  remove(name) {
    const cleanName = PureUtils.sanitizeSheetName(name);

    return LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      AuthAdapter.assertAdmin(ss, 'removerVendedor');
      assertNotSystemSheet_(cleanName);

      const sheet = SheetsAdapter.getSheet(ss, cleanName);
      if (!sheet) throw new Error(`Vendedor '${cleanName}' não encontrado.`);

      replaceOwnerReferences_(ss, cleanName, '');
      sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach((p) => {
        try {
          p.remove();
        } catch (err) {
          AppLogger.warn('protection_remove_failed', { vendor: cleanName, error: err });
        }
      });
      ss.deleteSheet(sheet);
      SpreadsheetApp.flush();

      AppLogger.info('vendor_removed', { vendor: cleanName });
      return 'Vendedor removido com sucesso.\n\nA listagem de distribuição será atualizada automaticamente.';
    });
  },

  reassign(originName, targetName) {
    const cleanOrigin = PureUtils.sanitizeSheetName(originName);
    const cleanTarget = PureUtils.sanitizeSheetName(targetName);
    if (cleanOrigin === cleanTarget) {
      throw new Error('A aba de origem e destino devem ser diferentes.');
    }

    return LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      AuthAdapter.assertAdmin(ss, 'reatribuirVendedor');
      assertNotSystemSheet_(cleanOrigin);
      assertNotSystemSheet_(cleanTarget);

      const originSheet = SheetsAdapter.getSheetOrThrow(ss, cleanOrigin);
      const targetSheet = SheetsAdapter.getSheetOrThrow(ss, cleanTarget);
      const baseSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEET_BASE_GERAL);

      const originLastRow = originSheet.getLastRow();
      if (originLastRow <= 1) {
        return 'Nenhum lead para transferir.';
      }

      const transferCols = Math.min(CONFIG.SELLER_SHEET.TOTAL_COLS, Math.max(1, originSheet.getLastColumn()));
      const originRows = originSheet.getRange(2, 1, originLastRow - 1, transferCols).getValues();
      const idsToMove = new Set(originRows.map((r) => String(r[0] || '').trim()).filter(Boolean));

      targetSheet.getRange(targetSheet.getLastRow() + 1, 1, originRows.length, transferCols).setValues(originRows);

      const baseLastRow = baseSheet.getLastRow();
      if (baseLastRow > 1 && idsToMove.size > 0) {
        const baseData = baseSheet.getRange(2, 1, baseLastRow - 1, CONFIG.COLUNA_STATUS).getValues();
        const updates = new Map();
        baseData.forEach((row, idx) => {
          const id = String(row[0] || '').trim();
          if (id && idsToMove.has(id)) {
            updates.set(idx + 2, cleanTarget);
          }
        });
        SheetsAdapter.updateColumnBatch(baseSheet, CONFIG.COLUNA_RESPONSAVEL, updates, 2);
      }

      originSheet.getRange(2, 1, originLastRow - 1, transferCols).clearContent();
      SpreadsheetApp.flush();

      AppLogger.info('vendor_leads_reassigned', { from: cleanOrigin, to: cleanTarget, moved: originRows.length });
      return `Leads reatribuídos com sucesso (${originRows.length} registro(s) transferido(s)).`;
    });
  }
});

function assertNotSystemSheet_(sheetName) {
  if (PropertiesAdapter.getSystemSheetsSet().has(sheetName)) {
    throw new Error(`Operação bloqueada: '${sheetName}' é uma aba protegida do sistema.`);
  }
}

function replaceOwnerReferences_(ss, oldName, newName) {
  const baseSheet = SheetsAdapter.getSheet(ss, CONFIG.SHEET_BASE_GERAL);
  if (!baseSheet) return;
  const lastRow = baseSheet.getLastRow();
  if (lastRow <= 1) return;

  const owners = baseSheet.getRange(2, CONFIG.COLUNA_RESPONSAVEL, lastRow - 1, 1).getValues();
  const updates = new Map();
  owners.forEach((row, idx) => {
    if (String(row[0] || '').trim() === oldName) {
      updates.set(idx + 2, newName);
    }
  });
  SheetsAdapter.updateColumnBatch(baseSheet, CONFIG.COLUNA_RESPONSAVEL, updates, 2);
}
