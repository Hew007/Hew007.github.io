import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const contentRoot = path.join(rootDir, 'src', 'content');
const collections = ['posts', 'notes', 'essays'];

const KNOWN_CATEGORIES = new Set([
  'AI',
  '前端',
  'React',
  'Vue',
  'JavaScript',
  'Web API',
  '工程化',
  '安全',
  'DevOps',
  '运维',
  '测试',
  '独立开发',
  '博客',
  '技术',
]);

const AI_PATTERNS = [
  { label: '对仗否定（不是……而是……）', regex: /不是[^。！？\n]{1,35}而是/ },
  { label: '对仗否定（不是……也不是……）', regex: /不是[^。！？\n]{1,35}也不是/ },
  { label: '夸张修辞（敲响……丧钟）', regex: /敲响[^。！？\n]{0,20}丧钟/ },
  { label: '宏大修辞（划出……分水岭）', regex: /划出[^。！？\n]{0,12}分水岭/ },
  { label: '总结套话（综上所述）', regex: /综上所述/ },
  { label: '总结套话（总而言之）', regex: /总而言之/ },
  { label: '套话过渡（不可否认）', regex: /不可否认/ },
];

function cjkEquivalentWidth(str) {
  let width = 0;
  for (const ch of str) {
    width += ch.charCodeAt(0) > 127 ? 1 : 0.5;
  }
  return width;
}

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: null, body: normalized, bodyStartLine: 1 };
  }
  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) {
    return { frontmatter: null, body: normalized, bodyStartLine: 1 };
  }
  const fmText = normalized.slice(4, endIdx);
  const afterEnd = normalized.indexOf('\n', endIdx + 4);
  const body = afterEnd === -1 ? '' : normalized.slice(afterEnd + 1);
  const bodyStartLine = afterEnd === -1 ? fmText.split('\n').length + 3 : normalized.slice(0, afterEnd + 1).split('\n').length;

  const data = {};
  for (const line of fmText.split('\n')) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
    }
    data[key] = val;
  }
  return { frontmatter: data, body, bodyStartLine };
}

function resolveTargetArg(arg) {
  if (fs.existsSync(arg) && fs.statSync(arg).isFile()) {
    return path.resolve(arg);
  }
  const relToRoot = path.resolve(rootDir, arg);
  if (fs.existsSync(relToRoot) && fs.statSync(relToRoot).isFile()) {
    return relToRoot;
  }
  if (fs.existsSync(relToRoot) && fs.statSync(relToRoot).isDirectory()) {
    for (const name of ['index.md', 'index.mdx']) {
      const candidate = path.join(relToRoot, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  for (const col of collections) {
    const base = path.join(contentRoot, col);
    for (const candidate of [
      path.join(base, arg, 'index.md'),
      path.join(base, arg, 'index.mdx'),
      path.join(base, `${arg}.md`),
      path.join(base, `${arg}.mdx`),
    ]) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function discoverDefaultTargets() {
  const files = [];
  try {
    const out = execSync('git status --porcelain', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let filePath = line.slice(3).trim();
      if (filePath.includes(' -> ')) {
        filePath = filePath.split(' -> ').pop().trim();
      }
      filePath = filePath.replace(/^"|"$/g, '');
      const abs = path.resolve(rootDir, filePath);
      if (abs.startsWith(contentRoot) && /\.(md|mdx)$/i.test(abs) && fs.existsSync(abs)) {
        files.push(abs);
      } else if (abs.startsWith(contentRoot) && fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
        for (const name of ['index.md', 'index.mdx']) {
          const candidate = path.join(abs, name);
          if (fs.existsSync(candidate)) files.push(candidate);
        }
      }
    }
  } catch {
    // ignore git errors and fall back to latest post
  }

  if (files.length > 0) {
    return Array.from(new Set(files));
  }

  const postsDir = path.join(contentRoot, 'posts');
  const candidates = [];
  for (const entry of fs.readdirSync(postsDir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      for (const name of ['index.md', 'index.mdx']) {
        const p = path.join(postsDir, entry.name, name);
        if (fs.existsSync(p)) {
          candidates.push({ path: p, mtime: fs.statSync(p).mtimeMs });
        }
      }
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      const p = path.join(postsDir, entry.name);
      candidates.push({ path: p, mtime: fs.statSync(p).mtimeMs });
    }
  }
  candidates.sort((a, b) => b.mtime - a.mtime);
  return candidates.length > 0 ? [candidates[0].path] : [];
}

function getCollectionName(filePath) {
  const rel = path.relative(contentRoot, filePath).replace(/\\/g, '/');
  return rel.split('/')[0] || '';
}

function checkFile(filePath) {
  const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const col = getCollectionName(filePath);
  const raw = fs.readFileSync(filePath, 'utf8');
  const { frontmatter, body, bodyStartLine } = parseFrontmatter(raw);
  const errors = [];
  const warnings = [];

  if (!frontmatter) {
    errors.push('缺少有效的 YAML frontmatter（--- ... ---）');
    return { rel, errors, warnings };
  }

  for (const req of col === 'posts' ? ['title', 'pubDate', 'description'] : ['title', 'pubDate']) {
    if (!frontmatter[req] || !frontmatter[req].trim()) {
      errors.push(`frontmatter 缺少必填字段: ${req}`);
    }
  }

  if (frontmatter.draft === 'true') {
    warnings.push('frontmatter: draft 为 true（构建时不会发布到正式站点）');
  }

  if (frontmatter.title) {
    const w = cjkEquivalentWidth(frontmatter.title);
    if (w > 29) {
      warnings.push(
        `标题宽度约 ${w.toFixed(1)} 个中文字符当量（建议 ≤ 29，避免 OG 分享卡片两行截断）`
      );
    }
  }

  if (col === 'posts' && frontmatter.category && !KNOWN_CATEGORIES.has(frontmatter.category)) {
    warnings.push(`未知 category "${frontmatter.category}"（建议复用站点已有分类）`);
  }

  const lines = body.split('\n');
  let inFence = false;
  const checkedSvgs = new Set();

  for (let i = 0; i < lines.length; i++) {
    const lineNo = bodyStartLine + i;
    const line = lines[i];

    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    // Duplicate H1 check
    if (/^#\s+\S/.test(line)) {
      warnings.push(`第 ${lineNo} 行: 正文出现一级标题 "${line.trim()}"（Astro 模板已自动渲染 frontmatter title 为 H1）`);
    }

    // Remove inline code spans before prose/math/image checks
    const stripped = line.replace(/`[^`]*`/g, '');

    // Relative image existence & SVG checks
    const imgRegex = /!\[[^\]]*\]\((\.[^)\s]+)(?:\s+"[^"]*")?\)/g;
    let imgMatch;
    while ((imgMatch = imgRegex.exec(stripped)) !== null) {
      const imgRef = imgMatch[1];
      const imgAbs = path.resolve(path.dirname(filePath), imgRef);
      if (!fs.existsSync(imgAbs)) {
        errors.push(`第 ${lineNo} 行: 引用的本地图片不存在 -> ${imgRef}`);
      } else if (/\.svg$/i.test(imgAbs) && !checkedSvgs.has(imgAbs)) {
        checkedSvgs.add(imgAbs);
        const svgContent = fs.readFileSync(imgAbs, 'utf8');
        if (/\bvar\(/.test(svgContent) || /\blight-dark\(/.test(svgContent)) {
          warnings.push(`本地 SVG "${imgRef}" 含有 var() 或 light-dark()，建议改为显式十六进制色值以防兼容性问题`);
        }
      }
    }

    // Raw LaTeX $...$ check (ignore currency like $25, $100, $10–$20)
    const mathRegex = /(?<!\\)\$(?!\s)([^$\n]{1,60})(?<!\s)\$/g;
    let mathMatch;
    while ((mathMatch = mathRegex.exec(stripped)) !== null) {
      const inner = mathMatch[1].trim();
      const after = stripped.slice(mathMatch.index + mathMatch[0].length);
      // Skip currency-like patterns: e.g. "$25 ... $50" or pure digits/commas/decimals followed by unit/space
      if (/^\d[\d,.]*$/.test(inner)) continue;
      if (/^\d[\d,.]*\s*(?:美元|元|万|亿|USD|k|K|m|M|b|B)/.test(inner)) continue;
      if (/^\d/.test(inner) && /^[a-zA-Z\d,.%\s/–-]/.test(after) && !/[\\^_{}]/.test(inner)) continue;
      // Likely LaTeX inline math
      if (/[\\^_{}]/.test(inner) || /^[A-Za-z](?:\s*[/+\-*=]\s*[A-Za-z0-9]+)*$/.test(inner)) {
        warnings.push(`第 ${lineNo} 行: 检测到疑似原始 LaTeX 公式 "$${inner}$"（本站 .md 未启用 KaTeX，建议改纯文本或 <sup>）`);
      }
    }

    // AI cliché check
    for (const pat of AI_PATTERNS) {
      if (pat.regex.test(stripped)) {
        warnings.push(`第 ${lineNo} 行: ${pat.label}`);
      }
    }
  }

  // Trailing (完) check
  const trimmedLines = lines.map((l) => l.trim()).filter(Boolean);
  if (trimmedLines.length > 0 && /^[（(]完[)）]$/.test(trimmedLines[trimmedLines.length - 1])) {
    warnings.push('文末含有 "(完)" 标记，建议移除以保持博客版式一致');
  }

  return { rel, errors, warnings };
}

function checkSkillBudgets() {
  const skillRoot = path.join(rootDir, '.agents', 'skills', 'blog-publish-workflow');
  const lineBudgets = [
    { rel: 'SKILL.md', max: 120 },
    { rel: path.join('references', 'editorial-style.md'), max: 80 },
    { rel: path.join('references', 'distribution-templates.md'), max: 80 },
  ];
  const evolutionRel = path.join('references', 'evolution-log.md');
  const maxEvolutionRows = 15;

  let failed = false;
  console.log('\nSkill 篇幅预算检查:');

  for (const item of lineBudgets) {
    const abs = path.join(skillRoot, item.rel);
    const displayRel = item.rel.replace(/\\/g, '/');
    if (!fs.existsSync(abs)) {
      console.log(`  ❌ [缺失] ${displayRel}`);
      failed = true;
      continue;
    }
    const raw = fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
    const lines = raw.endsWith('\n') ? raw.slice(0, -1).split('\n').length : raw.split('\n').length;
    const ok = lines <= item.max;
    if (!ok) failed = true;
    console.log(`  ${ok ? '✅' : '❌'} ${displayRel}: ${lines} / ${item.max} 行`);
  }

  const evolutionAbs = path.join(skillRoot, evolutionRel);
  const evolutionDisplay = evolutionRel.replace(/\\/g, '/');
  if (!fs.existsSync(evolutionAbs)) {
    console.log(`  ❌ [缺失] ${evolutionDisplay}`);
    failed = true;
  } else {
    const raw = fs.readFileSync(evolutionAbs, 'utf8').replace(/\r\n/g, '\n');
    const tableLines = raw.split('\n').filter((line) => /^\s*\|.*\|\s*$/.test(line));
    const dataRows = tableLines.filter((line, idx) => {
      if (idx === 0) return false; // header row
      if (/^\s*\|\s*[:\-\s|]+\|\s*$/.test(line)) return false; // separator row
      return true;
    });
    const ok = dataRows.length <= maxEvolutionRows;
    if (!ok) failed = true;
    console.log(`  ${ok ? '✅' : '❌'} ${evolutionDisplay}: ${dataRows.length} / ${maxEvolutionRows} 条观察记录`);
  }

  process.exit(failed ? 1 : 0);
}

const rawArgs = process.argv.slice(2);
if (rawArgs.includes('--check-skill')) {
  checkSkillBudgets();
}

const args = rawArgs.filter((a) => !a.startsWith('-'));
let targets = [];

if (args.length > 0) {
  for (const arg of args) {
    const resolved = resolveTargetArg(arg);
    if (!resolved) {
      console.error(`❌ 找不到目标文章: ${arg}`);
      process.exit(1);
    }
    targets.push(resolved);
  }
} else {
  targets = discoverDefaultTargets();
}

if (targets.length === 0) {
  console.log('未找到需要预检的文章。用法: npm run preflight -- <slug|文件路径>');
  process.exit(0);
}

let totalErrors = 0;
let totalWarnings = 0;

for (const target of targets) {
  const { rel, errors, warnings } = checkFile(target);
  totalErrors += errors.length;
  totalWarnings += warnings.length;

  console.log(`\n📄 预检: ${rel}`);
  if (errors.length === 0 && warnings.length === 0) {
    console.log('  ✅ 全部通过（0 错误，0 提醒）');
    continue;
  }
  for (const err of errors) {
    console.log(`  ❌ [错误] ${err}`);
  }
  for (const warn of warnings) {
    console.log(`  ⚠️  [提醒] ${warn}`);
  }
}

console.log(`\n汇总: ${targets.length} 篇文章，${totalErrors} 个错误，${totalWarnings} 条提醒`);
process.exit(totalErrors > 0 ? 1 : 0);
