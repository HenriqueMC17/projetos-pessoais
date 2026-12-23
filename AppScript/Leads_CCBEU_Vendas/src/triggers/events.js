/**
 * @OnlyCurrentDoc
 * Entry points globais do Sistema de Distribuição de Leads.
 * Contratos públicos preservados para menus, dialogs HTML e chamadas externas.
 */

function onOpen() {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu(CONFIG.MENU_TITLE)
      .addItem(CONFIG.MENU_ITEM, 'abrirDialogDistribuicao')
      .addSeparator()
      .addItem(CONFIG.MENU_PERMISSOES, 'aplicarPermissoes')
      .addSeparator()
      .addItem(CONFIG.MENU_AUDITORIA, 'abrirAuditoria')
      .addToUi();

    ui.createMenu(CONFIG.MENU_VENDEDORES_TITLE)
      .addItem(CONFIG.MENU_CADASTRO_VENDEDOR, 'abrirCadastroVendedor')
      .addSeparator()
      .addItem(CONFIG.MENU_RENOMEAR_VENDEDOR, 'abrirRenomearVendedor')
      .addItem(CONFIG.MENU_REMOVER_VENDEDOR, 'abrirRemoverVendedor')
      .addSeparator()
      .addItem(CONFIG.MENU_REATRIBUIR_VENDEDOR, 'abrirReatribuirVendedor')
      .addToUi();
  } catch (error) {
    ErrorHandler.handle(error, 'Erro ao inicializar o sistema de distribuição de leads.');
  }
}

function abrirDialogDistribuicao() {
  DistributionService.openDialog();
}

function distribuirLeadsViaHTML(quantidade, vendedoresSelecionados) {
  return DistributionService.distribute(quantidade, vendedoresSelecionados);
}

function aplicarPermissoes() {
  PermissionsService.applyAll();
}

function abrirAuditoria() {
  AuditService.openDialog();
}

function gerarRelatorioAuditoria(base) {
  return AuditService.buildReport(base);
}

function executarAuditoria() {
  return AuditService.execute();
}

function obterVendedoresDisponiveis() {
  return VendorService.listAvailable();
}

function obterNomesVendedores() {
  return VendorService.listAvailable().map((v) => v.nome);
}

function abrirCadastroVendedor() {
  VendorService.openDialog(CONFIG.HTML_FILES.CADASTRO, '➕ Cadastrar Novo Vendedor', 450, 320);
}

function cadastrarVendedor(nome, email) {
  return VendorService.register(nome, email);
}

function abrirRenomearVendedor() {
  VendorService.openDialog(CONFIG.HTML_FILES.RENOMEAR, '✏️ Renomear Vendedor', 450, 290);
}

function renomearVendedor(antigo, novo) {
  return VendorService.rename(antigo, novo);
}

function abrirRemoverVendedor() {
  VendorService.openDialog(CONFIG.HTML_FILES.REMOVER, '❌ Remover Vendedor', 420, 260);
}

function removerVendedor(nome) {
  return VendorService.remove(nome);
}

function abrirReatribuirVendedor() {
  VendorService.openDialog(CONFIG.HTML_FILES.REATRIBUIR, '🔄 Reatribuir Leads', 450, 300);
}

function reatribuirVendedor(origem, destino) {
  return VendorService.reassign(origem, destino);
}

function obterHTMLDialogo() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.DISTRIBUICAO).getContent();
}

function obterHTMLAuditoria() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.AUDITORIA).getContent();
}

function obterHTMLCadastroVendedor() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.CADASTRO).getContent();
}

function obterHTMLRenomearVendedor() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.RENOMEAR).getContent();
}

function obterHTMLRemoverVendedor() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.REMOVER).getContent();
}

function obterHTMLReatribuirVendedor() {
  return HtmlService.createHtmlOutputFromFile(CONFIG.HTML_FILES.REATRIBUIR).getContent();
}

function obterPlanilhaAtiva() {
  return SheetsAdapter.getActiveSpreadsheet();
}

function obterAba(ss, nomeAba) {
  return SheetsAdapter.getSheet(ss, nomeAba);
}

function validarCampoObrigatorio(valor, nomeCampo) {
  if (!PureUtils.isFilled(valor)) {
    throw new Error(`${nomeCampo} é obrigatório e não pode estar vazio.`);
  }
}

function validarEmail(email) {
  if (!PureUtils.isValidEmail(email)) {
    throw new Error(`E-mail inválido: ${email}`);
  }
}

function atualizarColunaEmLote(sheet, coluna, mapaAtualizacoes, primeiraLinha) {
  SheetsAdapter.updateColumnBatch(sheet, coluna, mapaAtualizacoes, primeiraLinha);
}

function processarEmLotes(itens, processador, tamanhoLote) {
  const size = tamanhoLote || CONFIG.BATCH_SIZE;
  const results = [];
  for (let i = 0; i < itens.length; i += size) {
    results.push(...itens.slice(i, i + size).map(processador));
    if (i + size < itens.length) Utilities.sleep(100);
  }
  return results;
}
