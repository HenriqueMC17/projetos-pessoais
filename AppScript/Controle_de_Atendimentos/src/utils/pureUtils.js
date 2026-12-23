/**
 * Funções utilitárias puras (sem dependência de serviços Google Apps Script).
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PureUtils = Object.freeze({
  /**
   * Verifica se um valor obrigatório foi preenchido (aceita número 0 e boolean false).
   * @param {*} value
   * @returns {boolean}
   */
  isFilled(value) {
    return value !== null && value !== undefined && String(value).trim() !== '';
  },

  /**
   * Valida formato básico de endereço de e-mail.
   * @param {string} email
   * @returns {boolean}
   */
  isValidEmail(email) {
    return typeof email === 'string' && EMAIL_PATTERN.test(email.trim());
  },

  /**
   * Mascara dados potencialmente sensíveis (e-mails/telefones) para logging estruturado.
   * @param {string} text
   * @returns {string}
   */
  redactPii(text) {
    if (typeof text !== 'string') {
      return '';
    }
    return text
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}\b/g, '[REDACTED_PHONE]');
  },

  /**
   * Gera identificador curto de correlação para rastreabilidade de erros.
   * @param {string} prefix
   * @returns {string}
   */
  createCorrelationId(prefix) {
    const tag = prefix || 'ERR';
    const ts = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 7);
    return `${tag}-${ts}-${rand}`.toUpperCase();
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PureUtils };
}
