/**
 * Adaptador de configuração em ScriptProperties (Zero Secrets hardcoded).
 */

const ConfigAdapter = Object.freeze({
  /**
   * Lê e valida o mapeamento de e-mails por setor configurado em Script Properties.
   * @returns {Object<string, Array<string>>}
   */
  getSectorEmailsMap() {
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.SECTOR_EMAILS_JSON);
    if (!raw) {
      throw new Error(CONFIG.MENSAGENS.ERRO_CONFIG_SETORES);
    }
    return AttendanceDomain.parseSectorEmailsMap(raw);
  },

  /**
   * Retorna o ID do calendário configurado ou 'primary'.
   * @returns {string}
   */
  getCalendarId() {
    const configured = PropertiesService.getScriptProperties().getProperty(CONFIG.PROPERTIES.CALENDAR_ID);
    const cleaned = configured ? configured.trim() : '';
    return cleaned || CONFIG.CALENDAR.DEFAULT_CALENDAR_ID;
  }
});
