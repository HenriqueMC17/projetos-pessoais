/**
 * Funções utilitárias puras (sem dependência de serviços Google Apps Script).
 */

const PureUtils = Object.freeze({
  createCorrelationId(prefix) {
    const tag = prefix || 'REC';
    return `${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
  },

  redactPii(text) {
    if (typeof text !== 'string') return '';
    return text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
  },

  normalizeVendorName(name) {
    return String(name === null || name === undefined ? '' : name).trim().toUpperCase();
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PureUtils };
}
