/**
 * Adaptador de PropertiesService para configuração e lista dinâmica de vendedoras.
 */

const PropertiesAdapter = Object.freeze({
  /**
   * Retorna lista base de vendedoras (ScriptProperties opcional ou defaults em CONFIG).
   * @returns {Array<string>}
   */
  getBaseVendors() {
    try {
      const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.VENDEDORAS_PADRAO_JSON);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(PureUtils.normalizeVendorName).filter(Boolean);
        }
      }
    } catch (error) {
      AppLogger.warn('base_vendors_property_invalid', { error });
    }
    return CONFIG.DEFAULT_VENDEDORAS.slice();
  },

  /**
   * Retorna lista consolidada (base + customizadas do documento), sem duplicatas.
   * @returns {Array<string>}
   */
  getVendorsList() {
    const combined = this.getBaseVendors();
    try {
      const rawCustom = PropertiesService.getDocumentProperties().getProperty(CONFIG.PROPERTIES.VENDEDORAS_CUSTOM);
      if (rawCustom) {
        const customList = JSON.parse(rawCustom);
        if (Array.isArray(customList)) {
          customList.forEach((name) => {
            const normalized = PureUtils.normalizeVendorName(name);
            if (normalized && !combined.includes(normalized)) {
              combined.push(normalized);
            }
          });
        }
      }
    } catch (error) {
      AppLogger.error('custom_vendors_read_failed', { error });
    }
    return combined;
  },

  /**
   * Persiste nova vendedora sob ScriptLock para evitar lost update concorrente.
   * @param {string} name
   * @returns {boolean}
   */
  addCustomVendor(name) {
    const normalized = PureUtils.normalizeVendorName(name);
    if (!normalized) return false;

    return LockUtils.withScriptLock(() => {
      const props = PropertiesService.getDocumentProperties();
      const baseVendors = this.getBaseVendors();
      let customList = [];
      const rawCustom = props.getProperty(CONFIG.PROPERTIES.VENDEDORAS_CUSTOM);
      if (rawCustom) {
        try {
          const parsed = JSON.parse(rawCustom);
          if (Array.isArray(parsed)) {
            customList = parsed.map(PureUtils.normalizeVendorName).filter(Boolean);
          }
        } catch (parseErr) {
          AppLogger.warn('custom_vendors_json_corrupted', { error: parseErr });
          customList = [];
        }
      }

      if (baseVendors.includes(normalized) || customList.includes(normalized)) {
        return false;
      }
      customList.push(normalized);
      props.setProperty(CONFIG.PROPERTIES.VENDEDORAS_CUSTOM, JSON.stringify(customList));
      return true;
    });
  },

  /**
   * Obtém URL HTTPS configurada para a API de feriados.
   * @returns {string}
   */
  getHolidaysApiUrl() {
    const configured = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.HOLIDAYS_API_URL);
    if (configured && ReceptiveDomain.isValidHttpsUrl(configured)) {
      return configured.trim();
    }
    if (configured) {
      AppLogger.warn('invalid_holidays_url_fallback', { configured: 'non-https-or-invalid' });
    }
    return CONFIG.DEFAULT_HOLIDAYS_API_URL;
  }
});
