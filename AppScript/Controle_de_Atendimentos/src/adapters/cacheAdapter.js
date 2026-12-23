/**
 * Adaptador de cache para janela curta de idempotência contra duplo clique.
 */

const CacheAdapter = Object.freeze({
  /**
   * Gera chave SHA-256 curta a partir do conteúdo do atendimento.
   * @param {string} rawSource
   * @returns {string}
   */
  computeIdempotencyKey(rawSource) {
    const digest = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      rawSource,
      Utilities.Charset.UTF_8
    );
    const hex = digest
      .map((byte) => ((byte < 0 ? byte + 256 : byte).toString(16).padStart(2, '0')))
      .join('');
    return CONFIG.IDEMPOTENCY.CACHE_PREFIX + hex.slice(0, 48);
  },

  /**
   * @param {string} key
   * @returns {boolean}
   */
  hasRecentSubmission(key) {
    return CacheService.getScriptCache().get(key) !== null;
  },

  /**
   * @param {string} key
   * @returns {void}
   */
  markSubmitted(key) {
    CacheService.getScriptCache().put(key, '1', CONFIG.IDEMPOTENCY.TTL_SECONDS);
  }
});
