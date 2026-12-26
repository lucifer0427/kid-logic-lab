#!/usr/bin/env node
/**
 * Kid Logic Lab — 6-Gate Automated Compliance & Governance Checker
 * Supports: --help | --gate <1-6> | --dist | --json
 * Zero external dependencies (Node.js 22+ built-ins only).
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`Kid Logic Lab Compliance & Governance Check (6 Gates)

Usage:
  node scripts/compliance-check.mjs [options]

Options:
  --help, -h         Show this help message and exit
  --gate <1-6>       Run only the specified gate (1..6)
  --dist             Also verify built dist/ size (< 30 MB) and required static assets
  --json             Output structured JSON report instead of human-readable table

Gates:
  1  Medical-claim red line scan (src/, public/, index.html, vite.config.ts, README.md)
  2  Anti-overstimulation & WCAG 2.1 AA checks (prefers-reduced-motion, :focus-visible, no >=3Hz blink)
  3  Child privacy, zero external CDN/tracker scan & strict CSP header verification
  4  MODA General Audience (0+) rating SVG, statutory warning & GitHub Pages IP disclosure
  5  Open-source license allowlist (no GPL/AGPL/LGPL/CC-BY-SA) & optional dist/ size (< 30 MB)
  6  Antigravity governance validation (.agents/rules/ & .agents/skills/ format & supply-chain safety)
`);
  process.exit(0);
}

const jsonMode = args.includes('--json');
const checkDist = args.includes('--dist');
const gateArgIdx = args.indexOf('--gate');
let selectedGate = null;
if (gateArgIdx !== -1) {
  const val = Number(args[gateArgIdx + 1]);
  if (!Number.isInteger(val) || val < 1 || val > 6) {
    console.error('Error: --gate must be an integer between 1 and 6.');
    process.exit(2);
  }
  selectedGate = val;
}

/** @type {{ gate: number, file: string, line: number, severity: 'Blocker' | 'Warning', message: string }[]} */
const findings = [];
/** @type {string[]} */
const notes = [];

function addFinding(gate, file, line, severity, message) {
  findings.push({ gate, file, line, severity, message });
}

function shouldRun(gateNum) {
  return selectedGate === null || selectedGate === gateNum;
}

function walkFiles(dirPath, exts) {
  const out = [];
  if (!fs.existsSync(dirPath)) return out;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
      out.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

function rel(filePath) {
  return path.relative(ROOT, filePath).replace(/\\/g, '/');
}

function getDirSizeBytes(dirPath) {
  let total = 0;
  if (!fs.existsSync(dirPath)) return 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) total += getDirSizeBytes(full);
    else total += fs.statSync(full).size;
  }
  return total;
}

const SCAN_TARGETS = [
  ...walkFiles(path.join(ROOT, 'src'), ['.ts', '.js', '.css', '.html', '.svg']),
  ...walkFiles(path.join(ROOT, 'public'), ['.svg', '.html', '.txt', '.js']),
  path.join(ROOT, 'index.html'),
  path.join(ROOT, 'vite.config.ts'),
  path.join(ROOT, 'README.md'),
].filter((f) => fs.existsSync(f));

// ===== GATE 1: Medical-claim red lines =====
if (shouldRun(1)) {
  const bannedPattern =
    /ADHD|注意力不足|過動|治療|療效|醫療|臨床|診斷|篩檢|處方|數位療法|DTx|矯正|改善疾病|改善機能|腦部機能|神經機能|前額葉|感統失調/i;
  const disclaimerAllowedFiles = new Set([
    'src/ui/components/SiteFooter.ts',
    'README.md',
  ]);
  let disclaimerExemptCount = 0;

  for (const file of SCAN_TARGETS) {
    const relPath = rel(file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((lineText, idx) => {
      const hasMarker = lineText.includes('compliance-disclaimer-line');
      if (hasMarker) {
        if (!disclaimerAllowedFiles.has(relPath)) {
          addFinding(1, relPath, idx + 1, 'Blocker', '未授權使用 compliance-disclaimer-line 豁免標記');
          return;
        }
        // Even on disclaimer lines, never permit specific disease names like ADHD or 過動
        if (/ADHD|注意力不足|過動/i.test(lineText)) {
          addFinding(1, relPath, idx + 1, 'Blocker', '免責聲明中不應出現特定疾病名稱（ADHD/注意力不足/過動）');
          return;
        }
        disclaimerExemptCount += 1;
        return;
      }

      const match = lineText.match(bannedPattern);
      if (match) {
        addFinding(
          1,
          relPath,
          idx + 1,
          'Blocker',
          `偵測到禁用醫療／療效關鍵字「${match[0]}」，請改用一般教育益智中性表述`,
        );
      }
    });
  }
  notes.push(`Gate 1 scanned ${SCAN_TARGETS.length} files (${disclaimerExemptCount} audited negative-disclaimer lines exempted in SiteFooter/README).`);
}

// ===== GATE 2: Anti-overstimulation & WCAG 2.1 AA =====
if (shouldRun(2)) {
  const cssPath = path.join(ROOT, 'src/style.css');
  if (!fs.existsSync(cssPath)) {
    addFinding(2, 'src/style.css', 1, 'Blocker', '找不到 src/style.css');
  } else {
    const css = fs.readFileSync(cssPath, 'utf8');
    if (!css.includes('prefers-reduced-motion')) {
      addFinding(2, 'src/style.css', 1, 'Blocker', '缺少 prefers-reduced-motion 媒體查詢降級樣式');
    }
    if (!css.includes(':focus-visible')) {
      addFinding(2, 'src/style.css', 1, 'Blocker', '缺少全域 :focus-visible 鍵盤焦點可見樣式');
    }
    if (/animation-duration\s*:\s*0\.01ms/i.test(css)) {
      addFinding(2, 'src/style.css', 1, 'Warning', '不建議全域使用 animation-duration: 0.01ms，請採 opt-in prefers-reduced-motion');
    }
    if (/(?:blink|flash|strobe)/i.test(css)) {
      addFinding(2, 'src/style.css', 1, 'Warning', '偵測到閃爍相關樣式關鍵字，請人工確認頻率 < 3 Hz');
    }
    notes.push('Gate 2 verified prefers-reduced-motion and :focus-visible in src/style.css.');
  }
}

// ===== GATE 3: Child privacy, zero external CDN/trackers & CSP =====
if (shouldRun(3)) {
  const forbiddenHosts =
    /fonts\.googleapis\.com|fonts\.gstatic\.com|google-analytics\.com|googletagmanager\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|connect\.facebook\.net|doubleclick\.net|googlesyndication\.com/i;
  const externalResourceTag =
    /(?:<script[^>]+src=["']https?:\/\/|<link[^>]+href=["']https?:\/\/|<img[^>]+src=["']https?:\/\/|@import\s+(?:url\()?["']?https?:\/\/|fetch\(["']https?:\/\/|new\s+WebSocket\(|new\s+XMLHttpRequest\()/i;

  for (const file of SCAN_TARGETS) {
    const relPath = rel(file);
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      const badHost = lineText.match(forbiddenHosts);
      if (badHost) {
        addFinding(3, relPath, idx + 1, 'Blocker', `禁止外部 CDN 或追蹤碼域名「${badHost[0]}」`);
      }
      if (relPath !== 'README.md' && externalResourceTag.test(lineText)) {
        addFinding(3, relPath, idx + 1, 'Blocker', '偵測到外部資源載入或遠端 fetch，違反零外洩 Local-First 原則');
      }
    });
  }

  const indexPath = path.join(ROOT, 'index.html');
  if (!fs.existsSync(indexPath)) {
    addFinding(3, 'index.html', 1, 'Blocker', '找不到 index.html');
  } else {
    const html = fs.readFileSync(indexPath, 'utf8');
    if (!/http-equiv=["']Content-Security-Policy["']/i.test(html)) {
      addFinding(3, 'index.html', 1, 'Blocker', 'index.html 缺少 Content-Security-Policy meta 標頭');
    }
    if (!/default-src\s+'self'/i.test(html)) {
      addFinding(3, 'index.html', 1, 'Blocker', "CSP 必須包含 default-src 'self'");
    }
    if (!/name=["']referrer["']/i.test(html)) {
      addFinding(3, 'index.html', 1, 'Warning', '建議於 index.html 配置 Referrer-Policy meta 標頭');
    }
  }
  notes.push('Gate 3 verified zero forbidden external CDNs/trackers and CSP meta header.');
}

// ===== GATE 4: MODA 0+ rating badge, statutory warnings & IP disclosure =====
if (shouldRun(4)) {
  const ratingPath = path.join(ROOT, 'public/rating-0plus.svg');
  if (!fs.existsSync(ratingPath)) {
    addFinding(4, 'public/rating-0plus.svg', 1, 'Blocker', '缺少普遍級（0+）分級圖示檔 public/rating-0plus.svg');
  }

  const footerPath = path.join(ROOT, 'src/ui/components/SiteFooter.ts');
  if (!fs.existsSync(footerPath)) {
    addFinding(4, 'src/ui/components/SiteFooter.ts', 1, 'Blocker', '缺少共用頁尾元件 SiteFooter.ts');
  } else {
    const footerText = fs.readFileSync(footerPath, 'utf8');
    if (!footerText.includes('普遍級（0+）')) {
      addFinding(4, 'src/ui/components/SiteFooter.ts', 1, 'Blocker', '頁尾缺少「普遍級（0+）」標示文字');
    }
    if (!footerText.includes('注意使用時間、避免沉迷、遊戲虛擬情節請勿模仿')) {
      addFinding(4, 'src/ui/components/SiteFooter.ts', 1, 'Blocker', '頁尾缺少法定防沉迷警語');
    }
    if (!footerText.includes('3010')) {
      addFinding(4, 'src/ui/components/SiteFooter.ts', 1, 'Warning', '建議於頁尾包含國健署「規律用眼 3010」提醒');
    }
  }

  const modalPath = path.join(ROOT, 'src/ui/components/ComplianceModal.ts');
  if (!fs.existsSync(modalPath)) {
    addFinding(4, 'src/ui/components/ComplianceModal.ts', 1, 'Blocker', '缺少隱私與安全聲明彈窗 ComplianceModal.ts');
  } else {
    const modalText = fs.readFileSync(modalPath, 'utf8');
    if (!modalText.includes('GitHub Pages') || !modalText.includes('IP')) {
      addFinding(4, 'src/ui/components/ComplianceModal.ts', 1, 'Blocker', '隱私聲明須如實揭露 GitHub Pages 託管端記錄連線 IP');
    }
  }
  notes.push('Gate 4 verified 0+ SVG rating badge, statutory warnings, and GitHub Pages IP disclosure.');
}

// ===== GATE 5: Open-source licenses & dist size (< 30 MB) =====
if (shouldRun(5)) {
  const lockPath = path.join(ROOT, 'package-lock.json');
  const blockedLicenses = /\b(?:AGPL|LGPL|GPL|CC-BY-SA)(?:-[\w.]+)?\b/i;

  if (!fs.existsSync(lockPath)) {
    addFinding(5, 'package-lock.json', 1, 'Blocker', '找不到 package-lock.json，無法驗證依賴授權');
  } else {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    let checkedPkgs = 0;
    for (const [pkgKey, meta] of Object.entries(lock.packages ?? {})) {
      if (!pkgKey) continue;
      checkedPkgs += 1;
      const lic = String(meta?.license ?? '');
      if (blockedLicenses.test(lic)) {
        addFinding(5, 'package-lock.json', 1, 'Blocker', `套件「${pkgKey}」授權為「${lic}」，違反禁令（禁止 GPL/AGPL/LGPL/CC-BY-SA）`);
      }
    }
    notes.push(`Gate 5 audited ${checkedPkgs} locked packages (zero copyleft violations).`);
  }

  for (const docFile of ['CREDITS.md', 'public/THIRD_PARTY_LICENSES.txt']) {
    if (!fs.existsSync(path.join(ROOT, docFile))) {
      addFinding(5, docFile, 1, 'Blocker', `缺少授權歸屬文件 ${docFile}`);
    }
  }

  if (checkDist) {
    const distPath = path.join(ROOT, 'dist');
    if (!fs.existsSync(distPath)) {
      addFinding(5, 'dist/', 1, 'Blocker', '找不到 dist/ 建置輸出，請先執行 npm run build');
    } else {
      const bytes = getDirSizeBytes(distPath);
      const mb = bytes / (1024 * 1024);
      notes.push(`Gate 5 dist/ size: ${mb.toFixed(2)} MB (limit: 30.00 MB).`);
      if (mb >= 30) {
        addFinding(5, 'dist/', 1, 'Blocker', `dist/ 體積達 ${mb.toFixed(2)} MB，超過 30 MB 建議上限`);
      }
      for (const reqAsset of ['dist/rating-0plus.svg', 'dist/THIRD_PARTY_LICENSES.txt']) {
        if (!fs.existsSync(path.join(ROOT, reqAsset))) {
          addFinding(5, reqAsset, 1, 'Blocker', `dist/ 缺少必要靜態資產 ${reqAsset}`);
        }
      }
    }
  }
}

// ===== GATE 6: Antigravity governance format & supply-chain safety =====
if (shouldRun(6)) {
  const validTriggers = new Set(['always_on', 'model_decision', 'glob', 'manual']);
  const suspiciousExec = /(?:curl\s+[^|\n]+\|\s*(?:sh|bash)|wget\s+[^|\n]+\|\s*(?:sh|bash)|powershell\s+-enc|invoke-expression|\biex\s*\()/i;

  function parseFrontmatter(raw) {
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!m) return null;
    const obj = {};
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) obj[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
    return obj;
  }

  const rulesDir = path.join(ROOT, '.agents/rules');
  const ruleFiles = walkFiles(rulesDir, ['.md']);
  if (ruleFiles.length === 0) {
    addFinding(6, '.agents/rules/', 1, 'Blocker', '未找到任何 .agents/rules/*.md 規則檔');
  }
  for (const rf of ruleFiles) {
    const relPath = rel(rf);
    const stat = fs.statSync(rf);
    const raw = fs.readFileSync(rf, 'utf8');
    const lines = raw.split(/\r?\n/);

    if (stat.size > 24000) {
      addFinding(6, relPath, 1, 'Blocker', `規則檔大小 ${stat.size} bytes 超過 24,000 bytes 上限`);
    }
    if (lines.length > 500) {
      addFinding(6, relPath, 1, 'Blocker', `規則檔行數 ${lines.length} 超過 500 行上限`);
    }
    const fm = parseFrontmatter(raw);
    if (!fm) {
      addFinding(6, relPath, 1, 'Blocker', '缺少合法 YAML frontmatter');
    } else {
      if ('alwaysOn' in fm) {
        addFinding(6, relPath, 1, 'Blocker', '不可使用駝峰式 alwaysOn，請改用 trigger: always_on');
      }
      if (!fm.trigger || !validTriggers.has(fm.trigger)) {
        addFinding(6, relPath, 1, 'Blocker', `trigger 值「${fm.trigger ?? ''}」不合法（須為 always_on/model_decision/glob/manual）`);
      }
    }
    if (suspiciousExec.test(raw)) {
      addFinding(6, relPath, 1, 'Blocker', '偵測到可疑遠端下載執行指令');
    }
  }

  const skillsDir = path.join(ROOT, '.agents/skills');
  const skillMdFiles = walkFiles(skillsDir, ['.md']);
  const mainSkills = skillMdFiles.filter((f) => path.basename(f) === 'SKILL.md');
  if (mainSkills.length === 0) {
    addFinding(6, '.agents/skills/', 1, 'Blocker', '未找到任何 SKILL.md 技能檔');
  }

  for (const sf of mainSkills) {
    const relPath = rel(sf);
    const stat = fs.statSync(sf);
    const raw = fs.readFileSync(sf, 'utf8');
    const lines = raw.split(/\r?\n/);

    if (stat.size > 24000) {
      addFinding(6, relPath, 1, 'Blocker', `SKILL.md 大小 ${stat.size} bytes 超過 24,000 bytes 上限`);
    }
    if (lines.length > 500) {
      addFinding(6, relPath, 1, 'Blocker', `SKILL.md 行數 ${lines.length} 超過 500 行上限`);
    }
    const fm = parseFrontmatter(raw);
    if (!fm || !fm.name || !fm.description) {
      addFinding(6, relPath, 1, 'Blocker', 'SKILL.md frontmatter 必須包含 name 與 description');
    } else {
      if (fm.name.length > 64 || !/^[a-z0-9-]+$/.test(fm.name)) {
        addFinding(6, relPath, 1, 'Blocker', `Skill name「${fm.name}」須為小寫英數加連字號且 <= 64 字元`);
      }
      if (fm.description.length > 1024) {
        addFinding(6, relPath, 1, 'Blocker', `Skill description 長度 ${fm.description.length} 超過 1,024 字元建議上限`);
      }
    }
  }

  for (const anyFile of skillMdFiles) {
    const raw = fs.readFileSync(anyFile, 'utf8');
    if (suspiciousExec.test(raw)) {
      addFinding(6, rel(anyFile), 1, 'Blocker', '偵測到可疑遠端下載執行指令');
    }
  }

  notes.push(`Gate 6 validated ${ruleFiles.length} rules and ${mainSkills.length} skills.`);
}

const blockers = findings.filter((f) => f.severity === 'Blocker');
const passed = blockers.length === 0;

if (jsonMode) {
  console.log(JSON.stringify({ passed, blockerCount: blockers.length, findings, notes }, null, 2));
} else {
  console.log('=== Kid Logic Lab Compliance & Governance Report ===');
  for (const n of notes) console.log(`INFO  ${n}`);
  if (findings.length === 0) {
    console.log('No violations detected.');
  } else {
    console.log('\n檔案路徑:行號 | 閘門 | 違反級別 | 修正建議');
    console.log('--- | --- | --- | ---');
    for (const f of findings) {
      console.log(`${f.file}:${f.line} | G${f.gate} | ${f.severity} | ${f.message}`);
    }
  }
  console.log(
    passed
      ? '\n[PASS - 可部署]'
      : `\n[BLOCK - 須修復 ${blockers.length} 項 Blocker]`,
  );
}

process.exit(passed ? 0 : 1);
