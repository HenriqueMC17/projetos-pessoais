/**
 * Regras puras de domínio do Sistema de Distribuição de Leads (testável em Node.js).
 */

const LeadsDomain = Object.freeze({
  /**
   * Valida solicitação de distribuição balanceada (Fail Fast).
   * @param {number|string} quantidade
   * @param {Array<string>} selectedVendors
   * @param {Array<string>} availableVendors
   * @param {number} maxLeadsPerOperation
   * @returns {{ valid: boolean, message: string, qty?: number }}
   */
  validateDistributionInput(quantidade, selectedVendors, availableVendors, maxLeadsPerOperation) {
    const qty = Number(quantidade);
    if (!Number.isInteger(qty) || qty <= 0) {
      return { valid: false, message: 'Quantidade inválida. Informe um número inteiro maior que zero.' };
    }
    if (!Array.isArray(selectedVendors) || selectedVendors.length === 0) {
      return { valid: false, message: 'Nenhum vendedor selecionado. Selecione pelo menos um vendedor.' };
    }

    const availableSet = new Set(availableVendors);
    const uniqueSelected = Array.from(new Set(selectedVendors.map((v) => String(v || '').trim())));
    const invalid = uniqueSelected.filter((name) => !availableSet.has(name));
    if (invalid.length > 0) {
      return { valid: false, message: `Vendedores inválidos ou não encontrados: ${invalid.join(', ')}` };
    }

    if (qty * uniqueSelected.length > maxLeadsPerOperation) {
      return {
        valid: false,
        message: `Quantidade solicitada excede o limite de ${maxLeadsPerOperation} leads por operação.`
      };
    }

    return { valid: true, message: '', qty };
  },

  /**
   * Planeja distribuição round-robin retornando apenas o mapa linha -> vendedor (sem side-effects).
   * @param {Array<Array<*>>} baseRows - Linhas de dados (a partir da linha 2)
   * @param {Array<string>} vendors - Vendedores válidos e únicos
   * @param {number} qtyPerVendor
   * @param {number} ownerColIndex - 0-based
   * @param {number} startRow - 1-based (normalmente 2)
   * @returns {{ updatesByRow: Map<number, string>, stats: Object }}
   */
  planRoundRobinDistribution(baseRows, vendors, qtyPerVendor, ownerColIndex, startRow) {
    const availableRows = [];
    for (let i = 0; i < baseRows.length; i++) {
      const owner = baseRows[i][ownerColIndex];
      if (owner === null || owner === undefined || String(owner).trim() === '') {
        availableRows.push(startRow + i);
      }
    }

    const statsByVendor = {};
    vendors.forEach((v) => { statsByVendor[v] = 0; });

    const totalNeeded = qtyPerVendor * vendors.length;
    const totalToAssign = Math.min(totalNeeded, availableRows.length);
    const updatesByRow = new Map();

    for (let i = 0; i < totalToAssign; i++) {
      const vendor = vendors[i % vendors.length];
      updatesByRow.set(availableRows[i], vendor);
      statsByVendor[vendor]++;
    }

    return {
      updatesByRow,
      stats: {
        totalDisponivel: availableRows.length,
        totalDistribuido: totalToAssign,
        totalNecessario: totalNeeded,
        porVendedor: statsByVendor
      }
    };
  },

  /**
   * Formata mensagem de sucesso da distribuição.
   * @param {Object} stats
   * @returns {string}
   */
  formatDistributionMessage(stats) {
    const lines = [
      'Distribuição concluída com sucesso!',
      '',
      `Total distribuído: ${stats.totalDistribuido} leads`,
      `Total disponível: ${stats.totalDisponivel} leads`,
      '',
      'Distribuição por vendedor:'
    ];
    Object.keys(stats.porVendedor).forEach((vendor) => {
      lines.push(`• ${vendor}: ${stats.porVendedor[vendor]} leads`);
    });
    if (stats.totalDistribuido < stats.totalNecessario) {
      lines.push('', '⚠ Atenção: Nem todos os leads solicitados puderam ser distribuídos.');
      lines.push('Não há leads suficientes disponíveis.');
    }
    return lines.join('\n');
  },

  /**
   * Resolve dinamicamente o índice 0-based da coluna Status na aba do vendedor.
   * Corrige divergência entre abas novas (col F / índice 5) e abas legadas (col I / índice 8).
   * @param {Array<*>} headerRow
   * @param {number} fallbackIndex
   * @returns {number}
   */
  resolveStatusColumnIndex(headerRow, fallbackIndex) {
    if (!Array.isArray(headerRow) || headerRow.length === 0) {
      return fallbackIndex;
    }
    const found = headerRow.findIndex((header) => {
      const norm = String(header || '')
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return norm === 'status' || norm.startsWith('status ');
    });
    return found !== -1 ? found : fallbackIndex;
  },

  /**
   * Calcula estatísticas gerais da base de leads usando Map (protege contra keys de protótipo).
   * @param {Array<Array<*>>} baseRows
   * @param {Array<string>} vendorNames
   * @param {number} ownerColIndex
   * @returns {Object}
   */
  buildAuditSummary(baseRows, vendorNames, ownerColIndex) {
    const byVendor = new Map();
    vendorNames.forEach((v) => byVendor.set(v, 0));

    let assigned = 0;
    let available = 0;

    for (let i = 0; i < baseRows.length; i++) {
      const rawOwner = baseRows[i][ownerColIndex];
      const owner = rawOwner === null || rawOwner === undefined ? '' : String(rawOwner).trim();
      if (!owner) {
        available++;
        continue;
      }
      assigned++;
      if (byVendor.has(owner)) {
        byVendor.set(owner, byVendor.get(owner) + 1);
      } else {
        byVendor.set('Outros', (byVendor.get('Outros') || 0) + 1);
      }
    }

    const total = baseRows.length;
    const rate = total > 0 ? ((assigned / total) * 100).toFixed(1) : '0.0';
    return {
      totalLeads: total,
      leadsAtribuidos: assigned,
      leadsDisponiveis: available,
      taxaDistribuicao: rate,
      porVendedor: Object.fromEntries(byVendor.entries())
    };
  },

  /**
   * Audita duplicidades, divergências de status e inconsistências de atribuição.
   * @param {Array<Array<*>>} baseRows
   * @param {Array<{ vendor: string, rows: Array<Array<*>>, statusColIndex: number }>} vendorSheetsData
   * @param {Object} colIndices - { id, owner, status, firstContact }
   * @param {number} startRow
   * @returns {Object}
   */
  runFullAudit(baseRows, vendorSheetsData, colIndices, startRow) {
    const duplicados = [];
    const divergencias = [];
    const semStatus = [];
    const semPrimeiroContato = [];
    const inconsistenciasDistribuicao = [];

    const idOccurrences = new Map();
    const baseById = new Map();

    for (let i = 0; i < baseRows.length; i++) {
      const row = baseRows[i];
      const rowNum = startRow + i;
      const idRaw = row[colIndices.id];
      const ownerRaw = row[colIndices.owner];
      const statusRaw = row[colIndices.status];
      const firstContactRaw = row[colIndices.firstContact];

      const idStr = idRaw === null || idRaw === undefined ? '' : String(idRaw).trim();
      const statusStr = statusRaw === null || statusRaw === undefined ? '' : String(statusRaw).trim();
      const firstContactStr = firstContactRaw === null || firstContactRaw === undefined ? '' : String(firstContactRaw).trim();

      if (idStr) {
        if (!idOccurrences.has(idStr)) {
          idOccurrences.set(idStr, []);
        }
        idOccurrences.get(idStr).push(rowNum);
        if (!baseById.has(idStr)) {
          baseById.set(idStr, row);
        }
      }

      if (!statusStr) {
        semStatus.push({ id: idStr || 'N/A', linha: rowNum, vendedor: ownerRaw || 'N/A' });
      } else if (!firstContactStr) {
        semPrimeiroContato.push({
          id: idStr || 'N/A',
          linha: rowNum,
          vendedor: ownerRaw || 'N/A',
          status: statusStr
        });
      }
    }

    idOccurrences.forEach((rowsList, id) => {
      if (rowsList.length > 1) {
        duplicados.push({ id, linhas: rowsList.join(', '), quantidade: rowsList.length });
      }
    });

    for (let s = 0; s < vendorSheetsData.length; s++) {
      const sheetInfo = vendorSheetsData[s];
      for (let i = 0; i < sheetInfo.rows.length; i++) {
        const vRow = sheetInfo.rows[i];
        const idRaw = vRow[colIndices.id];
        const idStr = idRaw === null || idRaw === undefined ? '' : String(idRaw).trim();
        if (!idStr || !baseById.has(idStr)) continue;

        const baseRow = baseById.get(idStr);
        const baseStatus = String(baseRow[colIndices.status] || '').trim();
        const vendorStatus = String(vRow[sheetInfo.statusColIndex] || '').trim();
        const baseOwner = String(baseRow[colIndices.owner] || '').trim();

        if (baseStatus && vendorStatus && baseStatus !== vendorStatus) {
          divergencias.push({
            id: idStr,
            vendedor: sheetInfo.vendor,
            base: baseStatus,
            vendedorStatus: vendorStatus
          });
        }

        if (baseOwner && baseOwner !== sheetInfo.vendor) {
          inconsistenciasDistribuicao.push({
            id: idStr,
            vendedorCorreto: baseOwner,
            vendedorErrado: sheetInfo.vendor,
            statusBase: baseStatus || 'N/A'
          });
        }
      }
    }

    return {
      duplicados,
      divergencias,
      semStatus,
      semPrimeiroContato,
      inconsistenciasDistribuicao
    };
  },

  /**
   * Calcula diferença de editores para atualização mínima de proteção.
   * @param {Array<string>} currentEditors
   * @param {Array<string>} desiredEditors
   * @param {Set<string>} protectedEmails - E-mails que não devem ser removidos (ex.: dono)
   * @returns {{ toRemove: Array<string>, toAdd: Array<string> }}
   */
  diffProtectionEditors(currentEditors, desiredEditors, protectedEmails) {
    const normalize = (e) => String(e || '').trim().toLowerCase();
    const currentSet = new Set(currentEditors.map(normalize).filter(Boolean));
    const desiredSet = new Set(desiredEditors.map(normalize).filter(Boolean));

    const toRemove = Array.from(currentSet).filter(
      (email) => !desiredSet.has(email) && !(protectedEmails && protectedEmails.has(email))
    );
    const toAdd = Array.from(desiredSet).filter((email) => !currentSet.has(email));
    return { toRemove, toAdd };
  }
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LeadsDomain };
}
