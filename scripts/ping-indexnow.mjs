import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function readSiteConfig() {
  const siteTs = fs.readFileSync(path.join(rootDir, 'src', 'config', 'site.ts'), 'utf8');
  const urlMatch = siteTs.match(/url:\s*['"]([^'"]+)['"]/);
  const keyMatch = siteTs.match(/indexNowKey:\s*['"]([^'"]+)['"]/);
  if (!urlMatch) {
    throw new Error('无法从 src/config/site.ts 解析 SITE.url');
  }
  if (!keyMatch || !keyMatch[1]) {
    throw new Error('无法从 src/config/site.ts 解析 SITE.indexing.indexNowKey');
  }
  return {
    siteUrl: urlMatch[1].replace(/\/+$/, ''),
    key: keyMatch[1].trim(),
  };
}

function verifyKeyFile(key) {
  const keyPath = path.join(rootDir, 'public', `${key}.txt`);
  if (!fs.existsSync(keyPath)) {
    throw new Error(`IndexNow 验证文件不存在: public/${key}.txt`);
  }
  const content = fs.readFileSync(keyPath, 'utf8').trim();
  if (content !== key) {
    throw new Error(`IndexNow 验证文件内容与 indexNowKey 不匹配: public/${key}.txt`);
  }
}

function collectAllFromSitemap(siteUrl) {
  const sitemapPath = path.join(rootDir, 'dist', 'sitemap-0.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error('未找到 dist/sitemap-0.xml，请先执行 npm run build');
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const urls = new Set();
  const locRegex = /<loc>([^<]+)<\/loc>/g;
  let m;
  while ((m = locRegex.exec(xml)) !== null) {
    const loc = m[1].trim();
    if (loc.startsWith(siteUrl)) {
      urls.add(loc);
    }
  }
  return Array.from(urls);
}

function collectChangedUrls(siteUrl) {
  let diffOut = '';
  try {
    diffOut = execSync('git diff --name-only HEAD~1 HEAD', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    console.log('未检测到上一提交（可能为浅克隆或首次提交），跳过变更检测。');
    return [];
  }

  const urls = new Set();
  const touchedCollections = new Set();
  let hasContentChange = false;

  for (const rawLine of diffOut.split(/\r?\n/)) {
    const file = rawLine.trim().replace(/\\/g, '/');
    if (!file) continue;

    const match = file.match(/^src\/content\/(posts|notes|essays)\/([^/]+?)(?:\/index\.mdx?|\/.*|\.mdx?)$/);
    if (!match) continue;

    const [, col, rawSlug] = match;
    const slug = rawSlug.replace(/\.(md|mdx)$/i, '');
    if (!slug) continue;

    // Skip deleted files
    const mdCandidates = [
      path.join(rootDir, 'src', 'content', col, slug, 'index.md'),
      path.join(rootDir, 'src', 'content', col, slug, 'index.mdx'),
      path.join(rootDir, 'src', 'content', col, `${slug}.md`),
      path.join(rootDir, 'src', 'content', col, `${slug}.mdx`),
    ];
    const existing = mdCandidates.find((p) => fs.existsSync(p));
    if (!existing) continue;

    // Skip drafts
    const text = fs.readFileSync(existing, 'utf8');
    if (/^draft:\s*true\s*$/m.test(text.split('---')[1] || '')) continue;

    urls.add(`${siteUrl}/${col}/${slug}/`);
    touchedCollections.add(col);
    hasContentChange = true;
  }

  if (hasContentChange) {
    urls.add(`${siteUrl}/`);
    for (const col of touchedCollections) {
      urls.add(`${siteUrl}/${col}/`);
    }
    urls.add(`${siteUrl}/rss.xml`);
    urls.add(`${siteUrl}/llms.txt`);
  }

  return Array.from(urls);
}

function parseArgs(argv) {
  let dryRun = false;
  let all = false;
  let explicitUrls = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--all') {
      all = true;
    } else if (arg === '--urls' && argv[i + 1]) {
      explicitUrls = argv[i + 1]
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);
      i += 1;
    }
  }
  return { dryRun, all, explicitUrls };
}

async function main() {
  const { dryRun, all, explicitUrls } = parseArgs(process.argv.slice(2));
  const { siteUrl, key } = readSiteConfig();
  verifyKeyFile(key);

  let urlList = [];
  if (explicitUrls.length > 0) {
    urlList = explicitUrls;
  } else if (all) {
    urlList = collectAllFromSitemap(siteUrl);
  } else {
    urlList = collectChangedUrls(siteUrl);
  }

  if (urlList.length === 0) {
    console.log('IndexNow: 本次提交没有新增或更新的已发布内容 URL，跳过推送。');
    return;
  }

  const host = new URL(siteUrl).host;
  const payload = {
    host,
    key,
    keyLocation: `${siteUrl}/${key}.txt`,
    urlList,
  };

  if (dryRun) {
    console.log('IndexNow [dry-run] payload:');
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const body = await res.text();
  if (res.status === 200 || res.status === 202) {
    console.log(`IndexNow 推送成功 (HTTP ${res.status})，共提交 ${urlList.length} 个 URL。`);
    if (body) console.log(body);
  } else {
    console.error(`IndexNow 推送失败 (HTTP ${res.status}): ${body}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`IndexNow 脚本错误: ${err.message}`);
  process.exit(1);
});
