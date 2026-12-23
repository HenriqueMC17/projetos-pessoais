/**
 * Regras puras de detecção de duplicidades e mesclagem de notas (sem dependências GAS).
 */

const DuplicateDomain = Object.freeze({
  /**
   * Analisa valores e responsáveis, preservando notas manuais e retornando plano único de notas.
   * @param {Object} input
   * @param {Array<*>} input.values
   * @param {Array<*>} input.owners
   * @param {Array<string>} input.existingNotes
   * @param {number} input.startRow
   * @param {string} input.noteTemplate
   * @param {string} input.notePrefix
   * @param {string} input.defaultOwnerLabel
   * @param {function(*): string} input.normalizer
   * @returns {{ duplicates: Array<Object>, updatedNotes: Array<Array<string>>, notesChanged: boolean, totalProcessed: number, totalEmpty: number, totalUnique: number }}
   */
  analyzeAndPlanNotes(input) {
    const firstSeenMap = new Map();
    const duplicates = [];
    const updatedNotes = [];
    let notesChanged = false;
    let totalProcessed = 0;
    let totalEmpty = 0;

    for (let i = 0; i < input.values.length; i++) {
      const currentRow = input.startRow + i;
      const rawValue = input.values[i];
      const normalized = input.normalizer(rawValue);
      const owner = input.owners[i] || input.defaultOwnerLabel;
      const existingNote = (input.existingNotes && input.existingNotes[i]) ? String(input.existingNotes[i]) : '';
      let nextNote = existingNote.indexOf(input.notePrefix) !== -1 ? '' : existingNote;

      if (!normalized) {
        totalEmpty++;
      } else {
        totalProcessed++;
        if (firstSeenMap.has(normalized)) {
          const original = firstSeenMap.get(normalized);
          duplicates.push({
            linha: currentRow,
            valor: rawValue,
            linhaOriginal: original.linha,
            responsavelOriginal: original.responsavel,
            responsavel: owner
          });
          nextNote = input.noteTemplate.replace('{linha}', String(original.linha));
        } else {
          firstSeenMap.set(normalized, { linha: currentRow, responsavel: owner });
        }
      }

      if (nextNote !== existingNote) {
        notesChanged = true;
      }
      updatedNotes.push([nextNote]);
    }

    return {
      duplicates,
      updatedNotes,
      notesChanged,
      totalProcessed,
      totalEmpty,
      totalUnique: firstSeenMap.size
    };
  },

  /**
   * Avalia apenas linhas editadas (suporta edição única e colagem em lote) em O(N + M).
   * Preserva notas manuais e limpa apenas notas de duplicidade quando o valor deixar de duplicar.
   * @param {Object} input
   * @param {Array<*>} input.allValues
   * @param {Array<*>} input.allOwners
   * @param {Array<string>} input.existingNotes
   * @param {number} input.startRow
   * @param {number} input.editedStartRow
   * @param {number} input.editedEndRow
   * @param {string} input.noteTemplate
   * @param {string} input.notePrefix
   * @param {string} input.defaultOwnerLabel
   * @param {function(*): string} input.normalizer
   * @returns {{ matches: Array<Object>, noteUpdates: Array<{ row: number, note: string }> }}
   */
  evaluateEditedRows(input) {
    const editedSet = new Set();
    for (let r = input.editedStartRow; r <= input.editedEndRow; r++) {
      editedSet.add(r);
    }

    // Indexa primeiro as linhas NÃO editadas para comparar com precisão mesmo em colagem múltipla.
    const indexMap = new Map();
    for (let i = 0; i < input.allValues.length; i++) {
      const rowNum = input.startRow + i;
      if (editedSet.has(rowNum)) continue;
      const norm = input.normalizer(input.allValues[i]);
      if (norm && !indexMap.has(norm)) {
        indexMap.set(norm, {
          linha: rowNum,
          responsavel: input.allOwners[i] || input.defaultOwnerLabel
        });
      }
    }

    const matches = [];
    const noteUpdates = [];

    for (let r = input.editedStartRow; r <= input.editedEndRow; r++) {
      const idx = r - input.startRow;
      if (idx < 0 || idx >= input.allValues.length) {
        continue;
      }
      const rawValue = input.allValues[idx];
      const norm = input.normalizer(rawValue);
      const existingNote = (input.existingNotes && input.existingNotes[idx]) ? String(input.existingNotes[idx]) : '';
      const hasDupNote = existingNote.indexOf(input.notePrefix) !== -1;

      if (!norm) {
        if (hasDupNote) {
          noteUpdates.push({ row: r, note: '' });
        }
        continue;
      }

      if (indexMap.has(norm)) {
        const original = indexMap.get(norm);
        matches.push({
          linhaEditada: r,
          linhaOriginal: original.linha,
          valor: rawValue,
          responsavelOriginal: original.responsavel
        });
        const newNote = input.noteTemplate.replace('{linha}', String(original.linha));
        if (newNote !== existingNote) {
          noteUpdates.push({ row: r, note: newNote });
        }
      } else {
        indexMap.set(norm, {
          linha: r,
          responsavel: input.allOwners[idx] || input.defaultOwnerLabel
        });
        if (hasDupNote) {
          noteUpdates.push({ row: r, note: '' });
        }
      }
    }

    return { matches, noteUpdates };
  },

  /**
   * Formata mensagem resumida de alerta com limite de itens para evitar truncamento da modal UI.
   * @param {Object} result
   * @param {number} maxItems
   * @param {Object} messages
   * @returns {string}
   */
  formatManualSummary(result, maxItems, messages) {
    if (result.duplicates.length === 0) {
      return (
        `${messages.SEM_DUPLICADOS}\n\n` +
        `Estatísticas:\n` +
        `• Valores processados: ${result.totalProcessed}\n` +
        `• Valores únicos: ${result.totalUnique}\n` +
        `• Valores vazios: ${result.totalEmpty}`
      );
    }

    const visible = result.duplicates.slice(0, maxItems);
    const lines = visible.map(
      (dup) => `• Linha ${dup.linha}: "${dup.valor}"\n  └─ Já existe na linha ${dup.linhaOriginal} (Responsável: ${dup.responsavelOriginal})`
    );
    const remaining = result.duplicates.length - visible.length;
    const overflowText = remaining > 0
      ? `\n\n... e mais ${remaining} duplicado(s). Verifique as notas na coluna D.`
      : '';

    return (
      `Os seguintes valores na coluna D são duplicados:\n\n${lines.join('\n\n')}${overflowText}\n\n` +
      `Estatísticas:\n` +
      `• Total de duplicados: ${result.duplicates.length}\n` +
      `• Valores processados: ${result.totalProcessed}\n` +
      `• Valores únicos: ${result.totalUnique}`
    );
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DuplicateDomain };
}
