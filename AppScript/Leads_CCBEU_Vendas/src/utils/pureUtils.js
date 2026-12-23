/**
 * Funções utilitárias puras (sem dependências de serviços GAS).
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PureUtils = Object.freeze({
  isFilled(value) {
    return typeof value === 'string'
      ? value.trim() !== ''
      : value !== null && value !== undefined && String(value).trim() !== '';
  },

  isValidEmail(email) {
    return typeof email === 'string' && EMAIL_PATTERN.test(email.trim());
  },

  normalizeEmail(email) {
    return String(email === null || email === undefined ? '' : email).trim().toLowerCase();
  },

  normalizeHeaderKey(text) {
    return String(text === null || text === undefined ? '' : text)
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  },

  /**
   * Valida nome de aba para Google Sheets (proíbe caracteres reservados e nomes vazios/longos).
   * @param {string} name
   * @returns {string}
   */
  sanitizeSheetName(name) {
    if (typeof name !== 'string' || name.trim() === '') {
      throw new Error('Nome da aba é obrigatório e não pode estar vazio.');
    }
    const clean = name.trim();
    if (clean.length > 100) {
      throw new Error('Nome da aba excede o limite de 100 caracteres.');
    }
    if (/[:\\/?*[\]]/.test(clean)) {
      throw new Error('Nome da aba contém caracteres inválidos (: \\ / ? * [ ]).');
    }
    return clean;
  },

  redactPii(text) {
    if (typeof text !== 'string') return '';
    return text
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}\b/g, '[REDACTED_PHONE]');
  },

  createCorrelationId(prefix) {
    const tag = prefix || 'LEAD';
    return `${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PureUtils };
}
