/**
 * Regras puras de domínio do Sistema de Controle de Receptivas (testável em Node.js).
 * Trabalha exclusivamente com chaves ISO 'YYYY-MM-DD' para eliminar bugs de fuso horário.
 */

const ReceptiveDomain = Object.freeze({
  /**
   * Valida mês e ano conforme limites de configuração.
   * @param {number} mes
   * @param {number} ano
   * @param {Object} limits
   * @param {Object} messages
   * @returns {{ valido: boolean, mensagem: string }}
   */
  validateMonthYear(mes, ano, limits, messages) {
    if (!Number.isInteger(mes) || mes < limits.MIN_MONTH || mes > limits.MAX_MONTH) {
      return { valido: false, mensagem: messages.MES_INVALIDO };
    }
    if (!Number.isInteger(ano) || ano < limits.MIN_YEAR || ano > limits.MAX_YEAR) {
      return { valido: false, mensagem: messages.ANO_INVALIDO };
    }
    return { valido: true, mensagem: '' };
  },

  /**
   * Faz parse de string numérica inteira estrita (rejeita "3abc" ou "3.5").
   * @param {string} rawText
   * @returns {number|null}
   */
  parseStrictInt(rawText) {
    const cleaned = String(rawText === null || rawText === undefined ? '' : rawText).trim();
    if (!/^\d+$/.test(cleaned)) {
      return null;
    }
    const parsed = Number(cleaned);
    return Number.isSafeInteger(parsed) ? parsed : null;
  },

  /**
   * Analisa resposta de seleção de vendedoras (ex: "1, 2, 5").
   * @param {string} rawText
   * @param {Array<string>} availableVendors
   * @returns {{ action: 'invalid'|'add'|'selected', vendors: Array<string> }}
   */
  parseVendorSelection(rawText, availableVendors) {
    const addOptionIndex = availableVendors.length + 1;
    const parts = String(rawText || '').split(',');
    const uniqueSelected = new Set();

    for (let i = 0; i < parts.length; i++) {
      const choice = ReceptiveDomain.parseStrictInt(parts[i]);
      if (choice === null) continue;
      if (choice === addOptionIndex) {
        return { action: 'add', vendors: [] };
      }
      if (choice >= 1 && choice <= availableVendors.length) {
        uniqueSelected.add(availableVendors[choice - 1]);
      }
    }

    if (uniqueSelected.size === 0) {
      return { action: 'invalid', vendors: [] };
    }
    return { action: 'selected', vendors: Array.from(uniqueSelected) };
  },

  /**
   * Converte payload JSON de feriados nacionais em array ordenado de chaves ISO 'YYYY-MM-DD'.
   * @param {Array<Object>} holidaysPayload
   * @param {number} year
   * @returns {Array<string>}
   */
  extractHolidayIsoDates(holidaysPayload, year) {
    if (!Array.isArray(holidaysPayload)) {
      throw new Error('Formato de resposta inválido da API de feriados.');
    }

    const isoDates = new Set();
    for (let i = 0; i < holidaysPayload.length; i++) {
      const item = holidaysPayload[i];
      if (!item || typeof item !== 'object') continue;

      const rawDate = (item.variableDates && item.variableDates[String(year)]) || item.date;
      const iso = normalizeHolidayDateToIso_(rawDate, year);
      if (iso) {
        isoDates.add(iso);
      }
    }
    return Array.from(isoDates).sort();
  },

  /**
   * Calcula dias úteis do mês excluindo domingos e feriados ISO (sem drift de timezone).
   * @param {number} mes - 1..12
   * @param {number} ano
   * @param {Set<string>} holidayIsoSet
   * @returns {Array<{ dia: number, isoDate: string, dataFormatada: string }>}
   */
  calculateBusinessDays(mes, ano, holidayIsoSet) {
    if (!Number.isInteger(mes) || !Number.isInteger(ano) || mes < 1 || mes > 12) {
      return [];
    }
    const holidays = holidayIsoSet instanceof Set ? holidayIsoSet : new Set();
    const daysInMonth = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    const result = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const utcDate = new Date(Date.UTC(ano, mes - 1, day));
      if (utcDate.getUTCMonth() !== mes - 1) continue;
      if (utcDate.getUTCDay() === 0) continue; // Domingo

      const mm = String(mes).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const isoDate = `${ano}-${mm}-${dd}`;
      if (holidays.has(isoDate)) continue;

      result.push({
        dia: day,
        isoDate,
        dataFormatada: `${dd}/${mm}/${ano}`
      });
    }
    return result;
  },

  /**
   * Constrói matrizes de valores/estilos em memória para escrita única em lote.
   * @param {Array<{ dataFormatada: string }>} businessDays
   * @param {Array<string>} selectedVendors
   * @param {Object} cfg - CONFIG
   * @param {Array<string>} headers - CABECALHOS
   * @returns {Object}
   */
  buildTableGrid(businessDays, selectedVendors, cfg, headers) {
    const numVendors = selectedVendors.length;
    const tableHeight = numVendors + 2;
    const groupHeight = tableHeight + 1;
    const totalDays = businessDays.length;
    const tableRowsCount = Math.ceil(totalDays / cfg.COLUMNS_PER_ROW);
    const activeColsCount = Math.min(totalDays, cfg.COLUMNS_PER_ROW);

    const totalRows = tableRowsCount * groupHeight;
    const totalCols =
      activeColsCount * cfg.TABLE_COLUMNS +
      Math.max(0, activeColsCount - 1) * (cfg.COLUMN_SPACING - cfg.TABLE_COLUMNS);

    const makeGrid = (fillValue) =>
      Array.from({ length: totalRows }, () => Array(totalCols).fill(fillValue));

    const values = makeGrid('');
    const backgrounds = makeGrid(null);
    const fontWeights = makeGrid('normal');
    const fontSizes = makeGrid(cfg.FONT_SIZES.NORMAL);
    const horizontalAlignments = makeGrid('center');
    const verticalAlignments = makeGrid('middle');
    const tableCoords = [];

    for (let k = 0; k < totalDays; k++) {
      const tableRow = Math.floor(k / cfg.COLUMNS_PER_ROW);
      const tableCol = k % cfg.COLUMNS_PER_ROW;
      const r0 = tableRow * groupHeight;
      const c0 = tableCol * cfg.COLUMN_SPACING;

      for (let c = 0; c < cfg.TABLE_COLUMNS; c++) {
        values[r0][c0 + c] = c === 0 ? businessDays[k].dataFormatada : '';
        backgrounds[r0][c0 + c] = cfg.COLORS.HEADER;
        fontWeights[r0][c0 + c] = 'bold';
        fontSizes[r0][c0 + c] = cfg.FONT_SIZES.HEADER;

        values[r0 + 1][c0 + c] = headers[c];
        backgrounds[r0 + 1][c0 + c] = cfg.COLORS.HEADER;
        fontWeights[r0 + 1][c0 + c] = 'bold';
      }

      for (let s = 0; s < numVendors; s++) {
        values[r0 + 2 + s][c0] = selectedVendors[s];
      }

      tableCoords.push({
        row: cfg.START_ROW + r0,
        col: 1 + c0,
        height: tableHeight,
        width: cfg.TABLE_COLUMNS,
        label: businessDays[k].dataFormatada
      });
    }

    return {
      totalRows,
      totalCols,
      values,
      backgrounds,
      fontWeights,
      fontSizes,
      horizontalAlignments,
      verticalAlignments,
      tableCoords
    };
  },

  /**
   * Valida URL externa garantindo HTTPS estrito.
   * @param {string} url
   * @returns {boolean}
   */
  isValidHttpsUrl(url) {
    return typeof url === 'string' && /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(url.trim());
  }
});

function normalizeHolidayDateToIso_(rawDate, year) {
  if (!rawDate || typeof rawDate !== 'string') return null;
  const parts = rawDate.trim().split('/');
  if (parts.length !== 3) return null;

  const day = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isInteger(day) || !Number.isInteger(month) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ReceptiveDomain };
}
