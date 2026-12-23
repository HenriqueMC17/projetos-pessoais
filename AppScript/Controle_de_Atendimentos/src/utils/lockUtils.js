/**
 * Utilitário de exclusão mútua via LockService com liberação garantida em finally.
 */

const LockUtils = Object.freeze({
  /**
   * Executa operação crítica sob ScriptLock.
   * @template T
   * @param {function(): T} operation
   * @param {number} [timeoutMs]
   * @param {string} [busyMessage]
   * @returns {T}
   */
  withScriptLock(operation, timeoutMs, busyMessage) {
    const lock = LockService.getScriptLock();
    const waitMs = timeoutMs || CONFIG.LOCK.TIMEOUT_MS;
    const acquired = lock.tryLock(waitMs);
    if (!acquired) {
      throw new Error(busyMessage || CONFIG.MENSAGENS.ERRO_LOCK);
    }
    try {
      return operation();
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Tenta executar operação opcional sob ScriptLock sem bloquear/lançar se ocupado.
   * Indicado para gatilhos simples (onEdit).
   * @param {function(): void} operation
   * @param {number} [timeoutMs]
   * @returns {boolean} True se executou; false se lock ocupado.
   */
  tryWithScriptLock(operation, timeoutMs) {
    const lock = LockService.getScriptLock();
    const waitMs = timeoutMs || CONFIG.LOCK.EDIT_TIMEOUT_MS;
    if (!lock.tryLock(waitMs)) {
      AppLogger.warn('lock_skipped_busy', { waitMs });
      return false;
    }
    try {
      operation();
      return true;
    } finally {
      lock.releaseLock();
    }
  }
});
