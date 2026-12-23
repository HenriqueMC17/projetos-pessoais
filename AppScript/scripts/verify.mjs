import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const APPS_SCRIPT_ROOT = path.resolve(SCRIPT_DIR, '..');
const PROJECTS = [
  'Controle_de_Atendimentos',
  'Controle_de_Receptiva',
  'Leads_CCBEU_Vendas',
  'Verificao_de_Duplicidade'
];
const MAX_SOURCE_LINES = 300;
const SECRET_PATTERN = /@ccbeu\.org|@espro\.org|@gmail\.com|AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}/;
const FORBIDDEN_CODE_PATTERN = /\b(TODO|FIXME|MOCK|STUB)\b|SandboxMode|innerHTML|outerHTML|document\.write/;

function walkFiles(dir, predicate, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, predicate, results);
    } else if (predicate(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

function fail(message, errors) {
  errors.push(message);
}

function extractGasRpcTargets(scriptCode) {
  const targets = [];
  const marker = 'google.script.run';
  let idx = scriptCode.indexOf(marker);
  while (idx !== -1) {
    let pos = idx + marker.length;
    while (pos < scriptCode.length) {
      while (pos < scriptCode.length && /\s/.test(scriptCode[pos])) pos++;
      if (scriptCode[pos] !== '.') break;
      pos++;
      const nameMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(scriptCode.slice(pos));
      if (!nameMatch) break;
      const methodName = nameMatch[1];
      pos += nameMatch[0].length;
      // Advance past matching closing parenthesis for this chained call
      let depth = 1;
      let quote = null;
      while (pos < scriptCode.length && depth > 0) {
        const ch = scriptCode[pos];
        if (quote) {
          if (ch === '\\') pos++;
          else if (ch === quote) quote = null;
        } else if (ch === '\'' || ch === '"' || ch === '`') {
          quote = ch;
        } else if (ch === '(') {
          depth++;
        } else if (ch === ')') {
          depth--;
        }
        pos++;
      }
      if (!['withSuccessHandler', 'withFailureHandler', 'withUserObject'].includes(methodName)) {
        targets.push(methodName);
        break;
      }
    }
    idx = scriptCode.indexOf(marker, pos);
  }
  return targets;
}

function runChecks() {
  const errors = [];
  let checkedJsCount = 0;
  let checkedHtmlCount = 0;
  let checkedJsonCount = 0;

  for (const project of PROJECTS) {
    const projectDir = path.join(APPS_SCRIPT_ROOT, project);
    const srcDir = path.join(projectDir, 'src');

    // 1. Validate JSON manifests & clasp example
    for (const jsonPath of [
      path.join(srcDir, 'appsscript.json'),
      path.join(projectDir, '.clasp.json.example')
    ]) {
      if (!fs.existsSync(jsonPath)) {
        fail(`Missing JSON file: ${path.relative(APPS_SCRIPT_ROOT, jsonPath)}`, errors);
        continue;
      }
      try {
        JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        checkedJsonCount++;
      } catch (err) {
        fail(`Invalid JSON in ${path.relative(APPS_SCRIPT_ROOT, jsonPath)}: ${err.message}`, errors);
      }
    }

    // 2. Check all JS files (syntax + line count + secret/forbidden scans)
    const jsFiles = walkFiles(projectDir, (p) => p.endsWith('.js'));
    for (const filePath of jsFiles) {
      const rel = path.relative(APPS_SCRIPT_ROOT, filePath);
      const content = fs.readFileSync(filePath, 'utf8');
      checkedJsCount++;

      try {
        execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' });
      } catch (err) {
        fail(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`, errors);
      }

      if (filePath.startsWith(srcDir)) {
        const lineCount = content.split(/\r?\n/).length;
        if (lineCount > MAX_SOURCE_LINES) {
          fail(`Line limit exceeded (${lineCount} > ${MAX_SOURCE_LINES}) in ${rel}`, errors);
        }
      }

      if (SECRET_PATTERN.test(content)) {
        fail(`Potential secret/PII detected in ${rel}`, errors);
      }
      if (FORBIDDEN_CODE_PATTERN.test(content)) {
        fail(`Forbidden pattern (TODO/MOCK/DOM sink/SandboxMode) in ${rel}`, errors);
      }
    }

    // 3. Reverse load-order VM check (GAS V8 flat global scope)
    const srcJsFiles = walkFiles(srcDir, (p) => p.endsWith('.js')).sort().reverse();
    const declaredSymbols = new Map();
    const vmContext = vm.createContext({
      console, Math, Date, JSON, Object, Array, Set, Map, RegExp, Number, String, Error, parseInt, isNaN
    });

    for (const filePath of srcJsFiles) {
      const rel = path.relative(APPS_SCRIPT_ROOT, filePath);
      const code = fs.readFileSync(filePath, 'utf8');

      for (const line of code.split(/\r?\n/)) {
        const match = /^(?:const|let|var|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/.exec(line);
        if (!match) continue;
        const symbol = match[1];
        if (!declaredSymbols.has(symbol)) declaredSymbols.set(symbol, []);
        declaredSymbols.get(symbol).push(rel);
      }

      try {
        vm.runInContext(code, vmContext, { filename: rel });
      } catch (err) {
        fail(`Top-level load error (reverse order) in ${rel}: ${err.message}`, errors);
      }
    }

    for (const [symbol, locations] of declaredSymbols.entries()) {
      if (locations.length > 1) {
        fail(`Global symbol collision in ${project}: "${symbol}" in ${locations.join(', ')}`, errors);
      }
    }

    // 4. Validate HTML files (no XSS sinks/secrets + inline script syntax)
    const htmlFiles = walkFiles(srcDir, (p) => p.endsWith('.html'));
    const eventsPath = path.join(srcDir, 'triggers', 'events.js');
    const eventsSource = fs.existsSync(eventsPath) ? fs.readFileSync(eventsPath, 'utf8') : '';

    for (const htmlPath of htmlFiles) {
      const rel = path.relative(APPS_SCRIPT_ROOT, htmlPath);
      const html = fs.readFileSync(htmlPath, 'utf8');
      checkedHtmlCount++;

      if (SECRET_PATTERN.test(html)) {
        fail(`Potential secret/PII detected in ${rel}`, errors);
      }
      if (FORBIDDEN_CODE_PATTERN.test(html)) {
        fail(`Forbidden pattern (TODO/MOCK/innerHTML/document.write) in ${rel}`, errors);
      }

      const scriptMatch = /<script>([\s\S]*?)<\/script>/i.exec(html);
      if (scriptMatch) {
        const scriptCode = scriptMatch[1];
        const tmpFile = path.join(os.tmpdir(), `gas-html-check-${process.pid}-${checkedHtmlCount}.js`);
        try {
          fs.writeFileSync(tmpFile, scriptCode, 'utf8');
          execFileSync(process.execPath, ['--check', tmpFile], { stdio: 'pipe' });
        } catch (err) {
          fail(`Inline JS syntax error in ${rel}: ${err.stderr?.toString() || err.message}`, errors);
        } finally {
          if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
        }

        // Verify every chained google.script.run server handler exists in triggers/events.js
        const rpcTargets = extractGasRpcTargets(scriptCode);
        for (const target of rpcTargets) {
          if (!new RegExp(`function\\s+${target}\\s*\\(`).test(eventsSource)) {
            fail(`Missing server RPC handler "${target}" referenced by ${rel}`, errors);
          }
        }
      }
    }

    // 5. Scan README files for hardcoded PII/secrets
    const readmePath = path.join(projectDir, 'README.md');
    if (fs.existsSync(readmePath) && SECRET_PATTERN.test(fs.readFileSync(readmePath, 'utf8'))) {
      fail(`Potential secret/PII detected in ${path.relative(APPS_SCRIPT_ROOT, readmePath)}`, errors);
    }
  }

  if (errors.length > 0) {
    console.error('VERIFICATION FAILED:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(
    `VERIFICATION PASSED: ${PROJECTS.length} projects, ${checkedJsCount} JS files, ` +
    `${checkedHtmlCount} HTML files, ${checkedJsonCount} JSON files.`
  );
}

runChecks();
