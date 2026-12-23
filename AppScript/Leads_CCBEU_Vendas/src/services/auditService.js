/**
 * Serviço de auditoria de leads com detecção dinâmica da coluna Status.
 */

const AuditService = Object.freeze({
  openDialog() {
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEET_BASE_GERAL);
      const html = HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.AUDITORIA)
        .setWidth(CONFIG.AUDIT_DIALOG_WIDTH)
        .setHeight(CONFIG.AUDIT_DIALOG_HEIGHT);
      SpreadsheetApp.getUi().showModalDialog(html, '🕵️ Auditoria dos Leads');
    } catch (error) {
      ErrorHandler.handle(error, 'Ocorreu um erro ao abrir a auditoria');
    }
  },

  buildReport(baseSheet) {
    const ss = SheetsAdapter.getActiveSpreadsheet();
    const { rows } = SheetsAdapter.readSheetData(baseSheet, CONFIG.COLUNA_RESPONSAVEL);
    if (rows.length === 0) {
      return {
        totalLeads: 0,
        leadsAtribuidos: 0,
        leadsDisponiveis: 0,
        taxaDistribuicao: '0.0',
        porVendedor: {}
      };
    }
    const vendorNames = SheetsAdapter.listVendorSheets(ss).map((v) => v.nome);
    return LeadsDomain.buildAuditSummary(rows, vendorNames, CONFIG.COLUNA_RESPONSAVEL - 1);
  },

  execute() {
    const ss = SheetsAdapter.getActiveSpreadsheet();
    const baseSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEET_BASE_GERAL);
    const { rows: baseRows } = SheetsAdapter.readSheetData(baseSheet, CONFIG.BASE_AUDIT_COLS);

    if (baseRows.length === 0) {
      return {
        duplicados: [],
        divergencias: [],
        semStatus: [],
        semPrimeiroContato: [],
        inconsistenciasDistribuicao: [],
        mensagem: 'Nenhum dado encontrado na base.'
      };
    }

    const vendorSheetsData = SheetsAdapter.listVendorSheets(ss).map((vendor) => {
      const sheet = SheetsAdapter.getSheet(ss, vendor.nomeAba);
      if (!sheet) {
        return { vendor: vendor.nome, rows: [], statusColIndex: CONFIG.SELLER_SHEET.DEFAULT_STATUS_INDEX };
      }
      const data = SheetsAdapter.readSheetData(sheet, CONFIG.BASE_AUDIT_COLS);
      const statusColIndex = LeadsDomain.resolveStatusColumnIndex(
        data.headers,
        CONFIG.SELLER_SHEET.DEFAULT_STATUS_INDEX
      );
      return { vendor: vendor.nome, rows: data.rows, statusColIndex };
    });

    const result = LeadsDomain.runFullAudit(
      baseRows,
      vendorSheetsData,
      {
        id: CONFIG.COLUNA_ID - 1,
        owner: CONFIG.COLUNA_RESPONSAVEL - 1,
        status: CONFIG.COLUNA_STATUS - 1,
        firstContact: CONFIG.COLUNA_PRIMEIRO_CONTATO - 1
      },
      2
    );

    AppLogger.info('audit_completed', {
      duplicados: result.duplicados.length,
      divergencias: result.divergencias.length,
      semStatus: result.semStatus.length,
      semPrimeiroContato: result.semPrimeiroContato.length,
      inconsistencias: result.inconsistenciasDistribuicao.length
    });
    return result;
  }
});
