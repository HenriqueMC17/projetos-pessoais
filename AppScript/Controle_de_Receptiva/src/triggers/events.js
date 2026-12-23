/**
 * @OnlyCurrentDoc
 * Entry points globais do Sistema de Controle de Receptivas.
 * Mantém todas as assinaturas públicas existentes para menus, botões e chamadas legadas.
 */

function onOpen() {
  ReceptiveService.buildMenu();
}

function gerarTabelasComPrompt() {
  ReceptiveService.runPromptFlow();
}

function gerarTabelas() {
  ReceptiveService.runPromptFlow();
}

function testarSistema() {
  ReceptiveService.runDiagnostics();
}

function gerarTabelasPorMesAno(mes, ano, vendedorasSelecionadas) {
  ReceptiveService.generateTables(mes, ano, vendedorasSelecionadas);
}

function gerarTabelasPorMesAnoEmLotes(mes, ano, vendedorasSelecionadas) {
  ReceptiveService.generateTables(mes, ano, vendedorasSelecionadas);
}

function obterFeriados(ano) {
  return HolidaysAdapter.getHolidayIsoSet(ano);
}

function calcularDiasUteis(mes, ano, feriados) {
  const isoSet = feriados instanceof Set ? feriados : new Set();
  return ReceptiveDomain.calculateBusinessDays(mes, ano, isoSet);
}

function obterOuCriarAba(ss, nomeAba) {
  return SheetsAdapter.getOrCreateSheet(ss, nomeAba);
}

function configurarAba(aba, mes, ano) {
  SheetsAdapter.configureSheetHeader(aba, mes, ano);
}

function obterListaVendedoras() {
  return PropertiesAdapter.getVendorsList();
}

function adicionarNovoVendedor(nome) {
  return PropertiesAdapter.addCustomVendor(nome);
}

function solicitarMes(ui) {
  return promptInteger_(ui, 'Mês', MENSAGENS.PROMPT_MES, MENSAGENS.MES_INVALIDO);
}

function solicitarAno(ui) {
  return promptInteger_(ui, 'Ano', MENSAGENS.PROMPT_ANO, MENSAGENS.ANO_INVALIDO);
}

function validarEntradas(mes, ano) {
  return ReceptiveDomain.validateMonthYear(mes, ano, CONFIG, MENSAGENS);
}

function solicitarVendedoras(ui) {
  return ReceptiveService.promptVendorSelection(ui);
}

function perguntarContinuar(ui) {
  return ui.alert('Continuar?', MENSAGENS.PROMPT_CONTINUAR, ui.ButtonSet.YES_NO) === ui.Button.YES;
}
