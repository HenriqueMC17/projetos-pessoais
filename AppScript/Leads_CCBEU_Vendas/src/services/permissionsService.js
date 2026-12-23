/**
 * Serviço de gerenciamento de permissões com autorização Fail-Closed e LockService.
 */

const PermissionsService = Object.freeze({
  applyAll() {
    try {
      const ss = SheetsAdapter.getActiveSpreadsheet();
      AuthAdapter.assertAdmin(ss, 'aplicarPermissoes');

      const results = LockUtils.withScriptLock(() => applyAllLocked_(ss));
      SpreadsheetApp.getUi().alert('Permissões Aplicadas', formatResults_(results), SpreadsheetApp.getUi().ButtonSet.OK);
      AppLogger.info('permissions_applied', {
        sucesso: results.sucesso.length,
        avisos: results.avisos.length,
        erros: results.erros.length
      });
    } catch (error) {
      ErrorHandler.handle(error, 'Erro ao aplicar permissões');
    }
  }
});

function applyAllLocked_(ss) {
  const adminEmails = Array.from(PropertiesAdapter.getAdminEmailsSet());
  const sellerMap = PropertiesAdapter.getSellerEmailsMap();
  const ownerEmail = AuthAdapter.getOwnerEmailSafe(ss);
  const vendors = SheetsAdapter.listVendorSheets(ss);

  const results = { sucesso: [], avisos: [], erros: [] };
  vendors.forEach((vendor) => {
    try {
      const sheet = SheetsAdapter.getSheet(ss, vendor.nomeAba);
      if (!sheet) {
        results.avisos.push(`Aba '${vendor.nomeAba}' não encontrada. Pulando...`);
        return;
      }

      const sellerEmail = resolveSellerEmail_(sheet, vendor.nome, sellerMap, adminEmails, ownerEmail);
      if (!sellerEmail) {
        results.avisos.push(`E-mail não determinado para '${vendor.nomeAba}'. Configure SELLER_EMAILS_JSON ou metadata.`);
        return;
      }

      const desiredEditors = [sellerEmail, ...adminEmails, ownerEmail].filter(PureUtils.isValidEmail);
      const outcome = SheetsAdapter.applySheetProtection(
        ss,
        sheet,
        desiredEditors,
        `Proteção automática - ${vendor.nome}`
      );
      if (outcome.updatedExisting) {
        results.avisos.push(`Aba '${vendor.nomeAba}' já estava protegida; permissões sincronizadas.`);
      }
      results.avisos.push(...outcome.warnings);

      if (!sheet.isSheetHidden()) {
        sheet.hideSheet();
      }
      results.sucesso.push(vendor.nomeAba);
    } catch (error) {
      AppLogger.error('sheet_permission_failed', { sheet: vendor.nomeAba, error });
      results.erros.push(`${vendor.nomeAba}: ${error.message}`);
    }
  });
  return results;
}

function resolveSellerEmail_(sheet, vendorName, sellerMap, adminEmails, ownerEmail) {
  const metaEmail = SheetsAdapter.readSellerEmailMetadata(sheet);
  if (metaEmail) return metaEmail;

  const cleanKey = vendorName.replace(/^Base_/i, '').trim().toLowerCase();
  if (sellerMap.has(cleanKey)) {
    return sellerMap.get(cleanKey);
  }

  const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
  if (protections.length > 0) {
    const excluded = new Set([...adminEmails, ownerEmail].filter(Boolean));
    const existing = protections[0]
      .getEditors()
      .map((u) => PureUtils.normalizeEmail(u.getEmail()))
      .find((email) => email && !excluded.has(email));
    if (existing) return existing;
  }
  return '';
}

function formatResults_(results) {
  const lines = ['🔐 Gerenciamento de Permissões', ''];
  if (results.sucesso.length > 0) {
    lines.push(`✅ Abas processadas (${results.sucesso.length}):`);
    results.sucesso.forEach((s) => lines.push(`   • ${s}`));
    lines.push('');
  }
  if (results.avisos.length > 0) {
    lines.push(`⚠️ Avisos (${results.avisos.length}):`);
    results.avisos.forEach((w) => lines.push(`   • ${w}`));
    lines.push('');
  }
  if (results.erros.length > 0) {
    lines.push(`❌ Erros (${results.erros.length}):`);
    results.erros.forEach((e) => lines.push(`   • ${e}`));
    lines.push('');
  }
  lines.push(`Resumo: ${results.sucesso.length} protegida(s), ${results.avisos.length} aviso(s), ${results.erros.length} erro(s).`);
  return lines.join('\n');
}
