/**
 * Adaptador de ScriptProperties para RBAC, e-mails e abas de sistema (Zero Secrets/PII hardcoded).
 */

const PropertiesAdapter = Object.freeze({
  getAdminEmailsSet() {
    const props = PropertiesService.getScriptProperties();
    const admins = new Set();

    const gestora = props.getProperty(CONFIG.PROPERTIES.GESTORA_EMAIL);
    if (gestora && PureUtils.isValidEmail(gestora)) {
      admins.add(PureUtils.normalizeEmail(gestora));
    }

    const rawAdmins = props.getProperty(CONFIG.PROPERTIES.ADMIN_EMAILS_JSON);
    if (rawAdmins) {
      try {
        const list = JSON.parse(rawAdmins);
        if (Array.isArray(list)) {
          list.forEach((email) => {
            if (PureUtils.isValidEmail(email)) {
              admins.add(PureUtils.normalizeEmail(email));
            }
          });
        }
      } catch (error) {
        AppLogger.error('invalid_admin_emails_json', { error });
      }
    }
    return admins;
  },

  getGestoraEmail() {
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.GESTORA_EMAIL);
    return raw && PureUtils.isValidEmail(raw) ? PureUtils.normalizeEmail(raw) : '';
  },

  getSellerEmailsMap() {
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.SELLER_EMAILS_JSON);
    if (!raw) return new Map();

    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return new Map();
      }
      const map = new Map();
      Object.keys(parsed).forEach((key) => {
        const email = parsed[key];
        if (PureUtils.isValidEmail(email)) {
          map.set(key.trim().toLowerCase(), PureUtils.normalizeEmail(email));
        }
      });
      return map;
    } catch (error) {
      AppLogger.error('invalid_seller_emails_json', { error });
      return new Map();
    }
  },

  getSystemSheetsSet() {
    const systemSheets = new Set([CONFIG.SHEET_BASE_GERAL]);
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.SYSTEM_SHEETS_JSON);
    if (!raw) return systemSheets;

    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((name) => {
          const clean = String(name || '').trim();
          if (clean) systemSheets.add(clean);
        });
      }
    } catch (error) {
      AppLogger.warn('invalid_system_sheets_json', { error });
    }
    return systemSheets;
  }
});
