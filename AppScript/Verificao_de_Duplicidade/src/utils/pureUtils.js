/**
 * Funções utilitárias puras (compatíveis com GAS V8 e Node.js).
 */

const PureUtils = Object.freeze({
  /**
   * Normaliza texto para comparação insensível a acentos, caixa e espaços extras.
   * Preserva valores falsy válidos como número 0 e boolean false.
   * @param {*} value
   * @returns {string}
   */
  normalizeText(value) {
    if (value === null || value === undefined) {
      return '';
    }
    const raw = value instanceof Date ? value.toISOString() : String(value);
    const trimmed = raw.trim();
    if (trimmed === '') {
      return '';
    }
    try {
      return trimmed
        .replace(/\s+/g, ' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    } catch (e) {
      return trimmed.toLowerCase();
    }
  },

  /**
   * Mascara potenciais dados pessoais em logs estruturados.
   * @param {string} text
   * @returns {string}
   */
  redactPii(text) {
    if (typeof text !== 'string') return '';
    return text
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}\b/g, '[REDACTED_PHONE]');
  },

  /**
   * Gera código curto de correlação.
   * @param {string} prefix
   * @returns {string}
   */
  createCorrelationId(prefix) {
    const tag = prefix || 'DUP';
    return `${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PureUtils };
}
