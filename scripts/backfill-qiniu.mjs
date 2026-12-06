import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const contentRoot = path.join(rootDir, 'src', 'content');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sourceArg = args.find((a) => !a.startsWith('--'));

if (!sourceArg) {
  console.error('用法: npm run backfill-qiniu -- <七牛云本地导出目录> [--dry-run]');
  process.exit(1);
}

const sourceDir = path.resolve(sourceArg);
if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
  console.error(`目录不存在: ${sourceDir}`);
  process.exit(1);
}

const relMap = new Map();
const baseMap = new Map();

function walkImages(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkImages(full);
      continue;
    }
    const rel = path.relative(sourceDir, full).replace(/\\/g, '/').replace(/@water$/i, '').toLowerCase();
    const base = path.basename(entry.name).replace(/@water$/i, '').toLowerCase();
    if (!relMap.has(rel)) relMap.set(rel, full);
    if (!baseMap.has(base)) baseMap.set(base, full);
  }
}

walkImages(sourceDir);

const contentFiles = [];
function walkContent(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkContent(full);
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      contentFiles.push(full);
    }
  }
}

for (const sub of ['posts', 'notes', 'essays']) {
  walkContent(path.join(contentRoot, sub));
}

const placeholderRegex = /^> 📷 待从七牛云回填图片：`([^`]+)`\s*$/gm;

let totalFound = 0;
let totalMatched = 0;
const unmatched = [];
const updatedFiles = [];

for (const filePath of contentFiles) {
  const raw = fs.readFileSync(filePath, 'utf8');
  if (!placeholderRegex.test(raw)) continue;
  placeholderRegex.lastIndex = 0;

  let fileMatched = 0;
  const articleDir = path.dirname(filePath);

  const next = raw.replace(placeholderRegex, (fullMatch, rawKey) => {
    totalFound += 1;
    const cleanKey = rawKey.trim().replace(/^\/+/, '');
    const keyLower = cleanKey.toLowerCase();
    const baseLower = path.basename(cleanKey).toLowerCase();

    const matchedSrc = relMap.get(keyLower) ?? baseMap.get(baseLower);
    if (!matchedSrc) {
      unmatched.push(`${path.relative(rootDir, filePath)} -> ${cleanKey}`);
      return fullMatch;
    }

    const destFilename = path.basename(cleanKey);
    const destPath = path.join(articleDir, destFilename);
    if (!dryRun) {
      fs.copyFileSync(matchedSrc, destPath);
    }

    totalMatched += 1;
    fileMatched += 1;
    const alt = path.basename(destFilename, path.extname(destFilename));
    return `![${alt}](./${destFilename})`;
  });

  if (fileMatched > 0) {
    if (!dryRun) {
      fs.writeFileSync(filePath, next, 'utf8');
    }
    updatedFiles.push(`${path.relative(rootDir, filePath)} (${fileMatched} 张)`);
  }
}

console.log(dryRun ? '[DRY RUN] 未写入文件，仅模拟匹配结果：' : '七牛云图片回填完成：');
console.log(`- 扫描到占位符总数: ${totalFound}`);
console.log(`- 成功匹配并替换: ${totalMatched}`);
console.log(`- 仍待补充: ${unmatched.length}`);

if (updatedFiles.length > 0) {
  console.log('\n已更新文章:');
  for (const f of updatedFiles) console.log(`  - ${f}`);
}

if (unmatched.length > 0) {
  console.log('\n未在导出目录中找到以下图片:');
  for (const u of unmatched) console.log(`  - ${u}`);
}
