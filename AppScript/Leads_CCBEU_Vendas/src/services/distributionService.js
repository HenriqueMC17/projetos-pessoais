/**
 * Serviço de distribuição balanceada com proteção contra concorrência (LockService).
 */

const DistributionService = Object.freeze({
  openDialog() {
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEET_BASE_GERAL);
      const html = HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.DISTRIBUICAO)
        .setWidth(CONFIG.DIALOG_WIDTH)
        .setHeight(CONFIG.DIALOG_HEIGHT);
      SpreadsheetApp.getUi().showModalDialog(html, CONFIG.DIALOG_TITLE);
    } catch (error) {
      ErrorHandler.handle(error, 'Erro ao abrir o diálogo de distribuição');
    }
  },

  distribute(quantidade, selectedVendors) {
    return LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      const baseSheet = SheetsAdapter.getSheetOrThrow(ss, CONFIG.SHEET_BASE_GERAL);

      const availableVendors = SheetsAdapter.listVendorSheets(ss).map((v) => v.nome);
      const validation = LeadsDomain.validateDistributionInput(
        quantidade,
        selectedVendors,
        availableVendors,
        CONFIG.MAX_LEADS_POR_OPERACAO
      );
      if (!validation.valid) {
        throw new Error(validation.message);
      }

      const uniqueVendors = Array.from(new Set(selectedVendors.map((v) => v.trim())));
      const { rows } = SheetsAdapter.readSheetData(baseSheet, CONFIG.COLUNA_RESPONSAVEL);
      const plan = LeadsDomain.planRoundRobinDistribution(
        rows,
        uniqueVendors,
        validation.qty,
        CONFIG.COLUNA_RESPONSAVEL - 1,
        2
      );

      if (plan.stats.totalDisponivel === 0) {
        throw new Error('Não há leads disponíveis para distribuição.\nTodos os leads já possuem responsável atribuído.');
      }

      if (plan.stats.totalDisponivel < plan.stats.totalNecessario) {
        AppLogger.warn('insufficient_leads_for_full_distribution', {
          available: plan.stats.totalDisponivel,
          needed: plan.stats.totalNecessario
        });
      }

      SheetsAdapter.updateColumnBatch(baseSheet, CONFIG.COLUNA_RESPONSAVEL, plan.updatesByRow, 2);
      SpreadsheetApp.flush();

      AppLogger.info('leads_distributed', {
        totalDistributed: plan.stats.totalDistribuido,
        vendorCount: uniqueVendors.length
      });

      return {
        sucesso: true,
        mensagem: LeadsDomain.formatDistributionMessage(plan.stats),
        estatisticas: plan.stats
      };
    });
  }
});
