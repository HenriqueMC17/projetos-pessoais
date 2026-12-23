/**
 * Adaptador de autenticação/autorização Fail-Closed (RBAC).
 * Elimina bypass via alerta YES/NO e trata Shared Drives (getOwner() === null).
 */

const AuthAdapter = Object.freeze({
  getOwnerEmailSafe(ss) {
    try {
      const owner = ss.getOwner();
      return owner ? PureUtils.normalizeEmail(owner.getEmail()) : '';
    } catch (error) {
      AppLogger.warn('owner_email_unavailable', { error });
      return '';
    }
  },

  getActiveUserEmailSafe() {
    try {
      return PureUtils.normalizeEmail(Session.getActiveUser().getEmail());
    } catch (error) {
      AppLogger.warn('active_user_email_unavailable', { error });
      return '';
    }
  },

  isAuthorizedAdmin(ss) {
    const activeEmail = this.getActiveUserEmailSafe();
    if (!activeEmail) {
      return false;
    }
    const ownerEmail = this.getOwnerEmailSafe(ss);
    if (ownerEmail && activeEmail === ownerEmail) {
      return true;
    }
    return PropertiesAdapter.getAdminEmailsSet().has(activeEmail);
  },

  assertAdmin(ss, actionName) {
    if (!this.isAuthorizedAdmin(ss)) {
      AppLogger.warn('unauthorized_admin_attempt', { action: actionName });
      throw new Error(CONFIG.MENSAGENS.ACESSO_NEGADO);
    }
  }
});
