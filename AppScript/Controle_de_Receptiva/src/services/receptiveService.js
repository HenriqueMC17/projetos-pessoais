/**
 * Serviço de aplicação do Sistema de Controle de Receptivas.
 * Substitui recursão ilimitada em prompts por loop iterativo com limite explícito.
 */

const ReceptiveService = Object.freeze({
  buildMenu() {
    try {
      // Não acessa PropertiesService em onOpen() (simple trigger / AuthMode.NONE);
      // a validação da lista de vendedoras ocorre em runPromptFlow() após autorização.
      SpreadsheetApp.getUi()
        .createMenu(CONFIG.MENU_TITLE)
        .addItem(CONFIG.MENU_ITEM, 'gerarTabelasComPrompt')
        .addToUi();
    } catch (error) {
      ErrorHandler.handle(error, MENSAGENS.ERRO_INICIALIZACAO);
    }
  },

  runPromptFlow() {
    try {
      const ui = SpreadsheetApp.getUi();
      const vendors = PropertiesAdapter.getVendorsList();
      if (vendors.length === 0) {
        ui.alert('Erro', MENSAGENS.ERRO_VAZIO, ui.ButtonSet.OK);
        return;
      }

      const month = promptInteger_(ui, 'Mês', MENSAGENS.PROMPT_MES, MENSAGENS.MES_INVALIDO);
      if (month === null) return;

      const year = promptInteger_(ui, 'Ano', MENSAGENS.PROMPT_ANO, MENSAGENS.ANO_INVALIDO);
      if (year === null) return;

      const validation = ReceptiveDomain.validateMonthYear(month, year, CONFIG, MENSAGENS);
      if (!validation.valido) {
        ui.alert('Validação', validation.mensagem, ui.ButtonSet.OK);
        return;
      }

      const selectedVendors = this.promptVendorSelection(ui);
      if (!selectedVendors || selectedVendors.length === 0) return;

      this.generateTables(month, year, selectedVendors);
      const successMsg = MENSAGENS.SUCESSO_GERACAO
        .replace('{mes}', MESES[month - 1])
        .replace('{ano}', String(year));
      ui.alert('Sucesso', successMsg, ui.ButtonSet.OK);
    } catch (error) {
      ErrorHandler.handle(error, MENSAGENS.ERRO_GERAR_TABELAS);
    }
  },

  promptVendorSelection(ui) {
    for (let attempt = 0; attempt < CONFIG.MAX_PROMPT_ATTEMPTS; attempt++) {
      const available = PropertiesAdapter.getVendorsList();
      const message = buildVendorPromptText_(available);
      const response = ui.prompt('Seleção de Vendedoras', message, ui.ButtonSet.OK_CANCEL);
      if (response.getSelectedButton() !== ui.Button.OK) {
        return null;
      }

      const text = response.getResponseText().trim();
      if (!text) {
        ui.alert('Erro', MENSAGENS.ERRO_SELECAO_VENDEDORAS, ui.ButtonSet.OK);
        continue;
      }

      const parsed = ReceptiveDomain.parseVendorSelection(text, available);
      if (parsed.action === 'add') {
        handleAddVendorPrompt_(ui);
        continue;
      }
      if (parsed.action === 'invalid') {
        ui.alert('Erro', MENSAGENS.ERRO_SELECAO_INVALIDA, ui.ButtonSet.OK);
        continue;
      }
      return parsed.vendors;
    }

    ui.alert('Aviso', MENSAGENS.ERRO_TENTATIVAS, ui.ButtonSet.OK);
    return null;
  },

  generateTables(month, year, selectedVendors) {
    if (!Number.isInteger(month) || !Number.isInteger(year)) {
      throw new Error('Mês e ano são obrigatórios.');
    }
    if (!Array.isArray(selectedVendors) || selectedVendors.length === 0) {
      throw new Error('Nenhuma vendedora selecionada.');
    }

    // Fetch externo fora do ScriptLock para não segurar lock durante I/O de rede.
    const holidaySet = HolidaysAdapter.getHolidayIsoSet(year);
    const businessDays = ReceptiveDomain.calculateBusinessDays(month, year, holidaySet);
    if (businessDays.length === 0) {
      throw new Error('Não há dias úteis no período especificado.');
    }

    const grid = ReceptiveDomain.buildTableGrid(businessDays, selectedVendors, CONFIG, CABECALHOS);

    LockUtils.withScriptLock(() => {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      const sheet = SheetsAdapter.getOrCreateSheet(ss, CONFIG.SHEET_NAME);
      SheetsAdapter.configureSheetHeader(sheet, month, year);
      SheetsAdapter.writeTableGrid(sheet, grid);
      SheetsAdapter.addActionButton(sheet);
      SpreadsheetApp.flush();
    });

    AppLogger.info('tables_generated', { month, year, businessDays: businessDays.length, vendors: selectedVendors.length });
  },

  runDiagnostics() {
    try {
      const ui = SpreadsheetApp.getUi();
      const checks = [
        `CONFIG: ${typeof CONFIG !== 'undefined' ? '✓' : '✗'}`,
        `VENDEDORAS: ${PropertiesAdapter.getVendorsList().length > 0 ? '✓' : '✗'}`,
        `ReceptiveDomain: ${typeof ReceptiveDomain !== 'undefined' ? '✓' : '✗'}`,
        `HolidaysAdapter: ${typeof HolidaysAdapter !== 'undefined' ? '✓' : '✗'}`,
        `SheetsAdapter: ${typeof SheetsAdapter !== 'undefined' ? '✓' : '✗'}`,
        `gerarTabelasComPrompt: ${typeof gerarTabelasComPrompt === 'function' ? '✓' : '✗'}`,
        `gerarTabelas: ${typeof gerarTabelas === 'function' ? '✓' : '✗'}`
      ];
      ui.alert('Teste do Sistema', `Resultado do Teste do Sistema:\n\n${checks.join('\n')}`, ui.ButtonSet.OK);
      AppLogger.info('diagnostics_completed', { checks });
    } catch (error) {
      ErrorHandler.handle(error, 'Erro ao testar sistema');
    }
  }
});

function promptInteger_(ui, title, promptText, invalidMsg) {
  const response = ui.prompt(title, promptText, ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) {
    return null;
  }
  const value = ReceptiveDomain.parseStrictInt(response.getResponseText());
  if (value === null) {
    ui.alert('Erro', invalidMsg, ui.ButtonSet.OK);
    return null;
  }
  return value;
}

function buildVendorPromptText_(available) {
  const lines = available.map((name, idx) => `${idx + 1}. ${name}`);
  lines.push(`${available.length + 1}. [+ ADICIONAR NOVO VENDEDOR]`);
  return (
    `Vendedoras disponíveis:\n\n${lines.join('\n')}\n\n` +
    'Digite os números separados por vírgula (ex: 1,2,3) ou escolha adicionar novo vendedor:'
  );
}

function handleAddVendorPrompt_(ui) {
  const promptNew = ui.prompt(
    'Adicionar Novo Vendedor',
    'Digite o nome do novo vendedor/vendedora:',
    ui.ButtonSet.OK_CANCEL
  );
  if (promptNew.getSelectedButton() !== ui.Button.OK) return;

  const cleanName = PureUtils.normalizeVendorName(promptNew.getResponseText());
  if (!cleanName) {
    ui.alert('Erro', 'Nome do vendedor não pode estar em branco.', ui.ButtonSet.OK);
    return;
  }

  const added = PropertiesAdapter.addCustomVendor(cleanName);
  if (added) {
    ui.alert('Sucesso', `Vendedor "${cleanName}" adicionado com sucesso!`, ui.ButtonSet.OK);
  } else {
    ui.alert('Aviso', `O vendedor "${cleanName}" já existe ou não pôde ser adicionado.`, ui.ButtonSet.OK);
  }
}
