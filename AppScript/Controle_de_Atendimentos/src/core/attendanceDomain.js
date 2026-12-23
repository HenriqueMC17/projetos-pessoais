/**
 * Regras puras de domínio do Sistema de Controle de Atendimentos.
 * Zero dependências de APIs Google Apps Script (100% testável em Node).
 */

const AttendanceDomain = Object.freeze({
  /**
   * Valida campos obrigatórios do formulário de atendimento.
   * @param {Array<*>} formValues - Colunas D..M
   * @param {Array<*>} basicData - [data, telefone, nomeCliente]
   * @param {Object} rules - CONFIG.FORM e CONFIG.MENSAGENS
   * @returns {{ valid: boolean, message: string }}
   */
  validateFormPayload(formValues, basicData, rules) {
    const requiredCount = rules.FORM.CAMPOS_OBRIGATORIOS;
    if (!Array.isArray(formValues) || formValues.length < requiredCount) {
      return { valid: false, message: rules.MENSAGENS.CAMPOS_OBRIGATORIOS };
    }

    const requiredSlice = formValues.slice(0, requiredCount);
    const hasMissingRequired = requiredSlice.some((value) => !AttendanceDomain.isFilled(value));
    if (hasMissingRequired) {
      return { valid: false, message: rules.MENSAGENS.CAMPOS_OBRIGATORIOS };
    }

    if (!Array.isArray(basicData) || basicData.length < 3) {
      return { valid: false, message: rules.MENSAGENS.DADOS_BASICOS_OBRIGATORIOS };
    }

    const [data, , nomeCliente] = basicData;
    if (!AttendanceDomain.isFilled(data) || !AttendanceDomain.isFilled(nomeCliente)) {
      return { valid: false, message: rules.MENSAGENS.DADOS_BASICOS_OBRIGATORIOS };
    }

    return { valid: true, message: '' };
  },

  /**
   * Calcula próximo ID inteiro positivo a partir de todos os IDs existentes (nunca retorna 1 por erro).
   * @param {Array<Array<*>>} idColumnValues
   * @returns {number}
   */
  computeNextId(idColumnValues) {
    if (!Array.isArray(idColumnValues) || idColumnValues.length === 0) {
      return 1;
    }
    let maxId = 0;
    for (let i = 0; i < idColumnValues.length; i++) {
      const raw = idColumnValues[i] && idColumnValues[i][0];
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed > maxId) {
        maxId = parsed;
      }
    }
    return maxId + 1;
  },

  /**
   * Processa contadores de status e tipos evitando colisão de chaves de protótipo via Map.
   * @param {Array<Array<*>>} rows
   * @param {Object} statusMap - CONFIG.STATUS
   * @param {number} tipoIndex
   * @param {number} statusIndex
   * @returns {{ statusRows: Array<Array<number>>, tipoRows: Array<Array<*>>, totalRegistros: number }}
   */
  buildDashboardCounters(rows, statusMap, tipoIndex, statusIndex) {
    const orderedStatuses = [
      statusMap.EM_ESPERA,
      statusMap.EM_ATENDIMENTO,
      statusMap.FINALIZADO
    ];
    const statusCounter = new Map();
    orderedStatuses.forEach((s) => statusCounter.set(s, 0));

    const tipoCounter = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!Array.isArray(row)) continue;

      const status = row[statusIndex];
      if (typeof status === 'string' && statusCounter.has(status)) {
        statusCounter.set(status, statusCounter.get(status) + 1);
      }

      const tipo = row[tipoIndex];
      if (AttendanceDomain.isFilled(tipo)) {
        const tipoKey = String(tipo).trim();
        tipoCounter.set(tipoKey, (tipoCounter.get(tipoKey) || 0) + 1);
      }
    }

    const statusRows = orderedStatuses.map((s) => [statusCounter.get(s)]);
    const tipoRows = Array.from(tipoCounter.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tipo, quantidade]) => [tipo, quantidade]);

    return {
      statusRows,
      tipoRows,
      totalRegistros: rows.length
    };
  },

  /**
   * Valida e normaliza mapa JSON de setores -> e-mails carregado de ScriptProperties.
   * @param {string} rawJson
   * @returns {Object<string, Array<string>>}
   */
  parseSectorEmailsMap(rawJson) {
    if (!rawJson || typeof rawJson !== 'string' || rawJson.trim() === '') {
      throw new Error('EMAILS_POR_SETOR_JSON não configurado em Script Properties.');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch (e) {
      throw new Error('EMAILS_POR_SETOR_JSON contém JSON inválido.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('EMAILS_POR_SETOR_JSON deve ser um objeto { setor: [emails] }.');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const normalized = {};
    const sectors = Object.keys(parsed);
    if (sectors.length === 0) {
      throw new Error('EMAILS_POR_SETOR_JSON deve conter ao menos um setor.');
    }

    sectors.forEach((sector) => {
      const cleanSector = sector.trim();
      const list = parsed[sector];
      if (!cleanSector || !Array.isArray(list) || list.length === 0) {
        throw new Error(`Setor inválido em EMAILS_POR_SETOR_JSON: "${sector}".`);
      }
      const cleanEmails = list
        .map((email) => String(email || '').trim().toLowerCase())
        .filter((email) => emailRegex.test(email));
      if (cleanEmails.length === 0) {
        throw new Error(`Setor "${cleanSector}" não possui e-mails válidos.`);
      }
      normalized[cleanSector] = Array.from(new Set(cleanEmails));
    });

    return Object.freeze(normalized);
  },

  /**
   * Constrói intervalo ISO local (sem deslocamento UTC) para Google Calendar API v3.
   * @param {string} dateYmd - "YYYY-MM-DD"
   * @param {string} timeHms - "HH:mm:ss"
   * @param {number} durationMinutes
   * @returns {{ startDateTime: string, endDateTime: string }}
   */
  buildEventDateRange(dateYmd, timeHms, durationMinutes) {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateYmd || '').trim());
    const timeMatch = /^(\d{2}):(\d{2}):(\d{2})$/.exec(String(timeHms || '').trim());
    if (!dateMatch || !timeMatch) {
      throw new Error('Data ou hora inválida para criação do evento.');
    }

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);
    const second = Number(timeMatch[3]);

    const startUtcRef = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      isNaN(startUtcRef.getTime()) ||
      startUtcRef.getUTCFullYear() !== year ||
      startUtcRef.getUTCMonth() !== month - 1 ||
      startUtcRef.getUTCDate() !== day
    ) {
      throw new Error('Data fora do intervalo de calendário válido.');
    }

    const safeDuration = Number(durationMinutes) > 0 ? Number(durationMinutes) : 30;
    const endUtcRef = new Date(startUtcRef.getTime() + safeDuration * 60000);

    return {
      startDateTime: formatUtcPartsIso_(startUtcRef),
      endDateTime: formatUtcPartsIso_(endUtcRef)
    };
  },

  /**
   * Formata descrição textual do evento de atendimento.
   * @param {Object} details
   * @returns {string}
   */
  formatEventDescription(details) {
    return [
      `Atendente: ${details.atendente || 'Não informado'}`,
      `Cliente: ${details.nomeCliente}`,
      `Telefone: ${details.telefone || 'Não informado'}`,
      `Setor: ${details.setor}`,
      `Tipo: ${details.tipo || 'Não informado'}`
    ].join('\n');
  },

  /**
   * Gera string canônica para hash de idempotência do envio.
   * @param {Array<*>} basicData
   * @param {Array<*>} formValues
   * @returns {string}
   */
  buildIdempotencySource(basicData, formValues) {
    const normalizePart = (v) => {
      if (v instanceof Date) return v.toISOString();
      return String(v === null || v === undefined ? '' : v).trim().toLowerCase();
    };
    return [...basicData.map(normalizePart), ...formValues.map(normalizePart)].join('|');
  },

  isFilled(value) {
    return value !== null && value !== undefined && String(value).trim() !== '';
  }
});

function formatUtcPartsIso_(dateObj) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${dateObj.getUTCFullYear()}-${pad(dateObj.getUTCMonth() + 1)}-${pad(dateObj.getUTCDate())}` +
    `T${pad(dateObj.getUTCHours())}:${pad(dateObj.getUTCMinutes())}:${pad(dateObj.getUTCSeconds())}`
  );
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AttendanceDomain };
}
