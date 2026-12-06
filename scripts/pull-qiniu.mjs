import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const contentRoot = path.join(rootDir, 'src', 'content');

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const PLACEHOLDER_REGEX = /^> 📷 待从七牛云回填图片：`([^`]+)`\s*$/gm;

const REGION_ALIASES = {
  // Official S3 Region IDs
  'cn-east-1': 'cn-east-1',
  'cn-east-2': 'cn-east-2',
  'cn-north-1': 'cn-north-1',
  'cn-south-1': 'cn-south-1',
  'us-north-1': 'us-north-1',
  'ap-southeast-1': 'ap-southeast-1',
  'ap-southeast-2': 'ap-southeast-2',
  'ap-southeast-3': 'ap-southeast-3',
  // Legacy Qiniu region codes
  z0: 'cn-east-1',
  z1: 'cn-north-1',
  z2: 'cn-south-1',
  na0: 'us-north-1',
  as0: 'ap-southeast-1',
  // Common Chinese labels
  '华东': 'cn-east-1',
  '华东-浙江': 'cn-east-1',
  '华东1': 'cn-east-1',
  '华东2': 'cn-east-2',
  '华东-浙江2': 'cn-east-2',
  '华北': 'cn-north-1',
  '华北-河北': 'cn-north-1',
  '华南': 'cn-south-1',
  '华南-广东': 'cn-south-1',
  '北美': 'us-north-1',
  '北美-洛杉矶': 'us-north-1',
  '东南亚': 'ap-southeast-1',
  '新加坡': 'ap-southeast-1',
  '亚太-新加坡': 'ap-southeast-1',
  '河内': 'ap-southeast-2',
  '亚太-河内': 'ap-southeast-2',
  '胡志明': 'ap-southeast-3',
  '亚太-胡志明': 'ap-southeast-3',
};

function printHelp() {
  console.log(`
用法: npm run pull-qiniu -- [--dry-run] [--help]

自动扫描 src/content/ 中全部 "待从七牛云回填图片" 占位符，将图片直接下载到各文章同级目录并替换为相对路径。
密钥和空间配置通过环境变量传入（不落盘、不进入 Git）：

方式 A · 有可用域名（测试域名或自定义域名）:
  $env:QINIU_DOMAIN="http://xxx.hd-bkt.clouddn.com"
  # 若为私有空间，额外提供 AK/SK（公开空间可省略）:
  # $env:QINIU_AK="你的AK"; $env:QINIU_SK="你的SK"
  npm run pull-qiniu

方式 B · 域名已全部过期，走七牛云 S3 兼容接口直下（无需域名）:
  $env:QINIU_AK="你的AK"
  $env:QINIU_SK="你的SK"
  $env:QINIU_BUCKET="你的空间名"
  # 可选（不填则自动查询空间所在区域，也支持填 cn-east-1 / z0 / 华东 等）:
  # $env:QINIU_REGION="cn-east-1"
  npm run pull-qiniu

常用选项:
  --dry-run   仅校验配置并预览待拉取清单与目标 URL，不下载、不改写文件
  --help      显示此帮助信息
`);
}

function encodeRFC3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Key(key) {
  return key
    .split('/')
    .map((seg) => encodeRFC3986(seg))
    .join('/');
}

function normalizeRegion(input) {
  if (!input) return '';
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  return REGION_ALIASES[trimmed] ?? REGION_ALIASES[lower] ?? lower;
}

function normalizeDomain(raw) {
  let d = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(d)) d = `http://${d}`;
  return d;
}

function signQiniuPrivateUrl(rawUrl, ak, sk) {
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const sep = rawUrl.includes('?') ? '&' : '?';
  const urlWithExp = `${rawUrl}${sep}e=${deadline}`;
  const hmac = crypto.createHmac('sha1', sk).update(urlWithExp).digest('base64');
  const urlSafeSign = hmac.replace(/\+/g, '-').replace(/\//g, '_');
  return `${urlWithExp}&token=${ak}:${urlSafeSign}`;
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function signS3GetRequest({ host, canonicalUri, region, ak, sk }) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const service = 's3';

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${EMPTY_SHA256}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'GET',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    EMPTY_SHA256,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${sk}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': EMPTY_SHA256,
    Authorization: `AWS4-HMAC-SHA256 Credential=${ak}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

async function detectQiniuRegion(ak, bucket) {
  const queryUrl = `https://uc.qbox.me/v4/query?ak=${encodeURIComponent(ak)}&bucket=${encodeURIComponent(bucket)}`;
  const res = await fetch(queryUrl);
  if (!res.ok) {
    throw new Error(`自动识别空间区域失败 (HTTP ${res.status})，请显式设置 QINIU_REGION（如 cn-east-1 / 华东）`);
  }
  const data = await res.json();
  const rawRegion = data?.hosts?.[0]?.region;
  const mapped = normalizeRegion(rawRegion);
  if (!mapped) {
    throw new Error('未能从七牛云响应中解析到空间区域，请显式设置 QINIU_REGION（如 cn-east-1 / 华东）');
  }
  return mapped;
}

function walkContentFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkContentFiles(full, out);
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function collectPlaceholders() {
  const files = [];
  for (const sub of ['posts', 'notes', 'essays']) {
    walkContentFiles(path.join(contentRoot, sub), files);
  }

  const tasks = [];
  const fileSet = new Set();

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    PLACEHOLDER_REGEX.lastIndex = 0;
    let match;
    while ((match = PLACEHOLDER_REGEX.exec(raw)) !== null) {
      const cleanKey = match[1].trim().replace(/^\/+/, '');
      fileSet.add(filePath);
      tasks.push({
        filePath,
        relFile: path.relative(rootDir, filePath),
        key: cleanKey,
        destFilename: path.basename(cleanKey),
        destPath: path.join(path.dirname(filePath), path.basename(cleanKey)),
      });
    }
  }

  return { tasks, fileCount: fileSet.size };
}

async function downloadWithRetry(buildReq, destPath, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const { url, headers } = buildReq();
      const res = await fetch(url, { headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('xml') || contentType.includes('html')) {
        throw new Error(`返回非图片内容 (${contentType})`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) {
        throw new Error('响应内容为空');
      }
      fs.writeFileSync(destPath, buf);
      return buf.length;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function runWithConcurrency(items, limit, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }
  const dryRun = args.includes('--dry-run');

  const domainEnv = (process.env.QINIU_DOMAIN || '').trim();
  const ak = (process.env.QINIU_AK || '').trim();
  const sk = (process.env.QINIU_SK || '').trim();
  const bucket = (process.env.QINIU_BUCKET || '').trim();
  const regionEnv = (process.env.QINIU_REGION || '').trim();

  let mode = '';
  let domain = '';
  let region = '';

  if (domainEnv) {
    mode = 'domain';
    domain = normalizeDomain(domainEnv);
  } else if (ak && sk && bucket) {
    mode = 's3';
    region = normalizeRegion(regionEnv);
    if (!region) {
      console.log('未指定 QINIU_REGION，正在向七牛云查询空间所在区域...');
      region = await detectQiniuRegion(ak, bucket);
    }
  } else {
    console.error('缺少必要环境变量，无法确定拉取方式。\n');
    printHelp();
    process.exit(1);
  }

  const { tasks, fileCount } = collectPlaceholders();
  if (tasks.length === 0) {
    console.log('未扫描到待回填的七牛云图片占位符，所有图片已本地化！');
    return;
  }

  console.log(`扫描到 ${tasks.length} 处待回填图片（分布在 ${fileCount} 篇文章中）`);
  if (mode === 'domain') {
    const authTag = ak && sk ? '私有签名下载' : '公开域名直下';
    console.log(`下载模式: 方式 A · 域名直下 (${domain}，${authTag})`);
  } else {
    console.log(`下载模式: 方式 B · S3 兼容接口 (bucket=${bucket}, region=${region}, endpoint=s3.${region}.qiniucs.com)`);
  }

  const buildRequest = (key) => {
    if (mode === 'domain') {
      const rawUrl = `${domain}/${encodeS3Key(key)}`;
      const url = ak && sk ? signQiniuPrivateUrl(rawUrl, ak, sk) : rawUrl;
      return { url, headers: {} };
    }
    const host = `s3.${region}.qiniucs.com`;
    const canonicalUri = `/${encodeRFC3986(bucket)}/${encodeS3Key(key)}`;
    const url = `https://${host}${canonicalUri}`;
    const headers = signS3GetRequest({ host, canonicalUri, region, ak, sk });
    return { url, headers };
  };

  if (dryRun) {
    const sample = buildRequest(tasks[0].key);
    console.log('\n[DRY RUN] 模拟配置校验通过，未下载或修改文件。');
    console.log(`示例目标 URL: ${sample.url}`);
    if (sample.headers.Authorization) {
      console.log(`示例 S3 签名头: ${sample.headers.Authorization.replace(/Signature=[0-9a-f]+/, 'Signature=<redacted>')}`);
    }
    return;
  }

  const succeededKeysByFile = new Map();
  const failures = [];
  let doneCount = 0;

  await runWithConcurrency(tasks, 5, async (task) => {
    try {
      const bytes = await downloadWithRetry(() => buildRequest(task.key), task.destPath);
      doneCount += 1;
      if (!succeededKeysByFile.has(task.filePath)) {
        succeededKeysByFile.set(task.filePath, new Set());
      }
      succeededKeysByFile.get(task.filePath).add(task.key);
      console.log(`[${doneCount}/${tasks.length}] ✓ ${task.key} -> ${path.relative(rootDir, task.destPath)} (${bytes} B)`);
    } catch (err) {
      doneCount += 1;
      const msg = err instanceof Error ? err.message : String(err);
      failures.push({ relFile: task.relFile, key: task.key, error: msg });
      console.error(`[${doneCount}/${tasks.length}] ✗ ${task.key} (${msg})`);
    }
  });

  // Update Markdown/MDX files only for successfully downloaded images
  let updatedFileCount = 0;
  for (const [filePath, okKeys] of succeededKeysByFile.entries()) {
    const raw = fs.readFileSync(filePath, 'utf8');
    PLACEHOLDER_REGEX.lastIndex = 0;
    const next = raw.replace(PLACEHOLDER_REGEX, (fullMatch, rawKey) => {
      const cleanKey = rawKey.trim().replace(/^\/+/, '');
      if (!okKeys.has(cleanKey)) return fullMatch;
      const destFilename = path.basename(cleanKey);
      const alt = path.basename(destFilename, path.extname(destFilename));
      return `![${alt}](./${destFilename})`;
    });
    if (next !== raw) {
      fs.writeFileSync(filePath, next, 'utf8');
      updatedFileCount += 1;
    }
  }

  console.log('\n拉取与回填汇总:');
  console.log(`- 成功下载并替换: ${tasks.length - failures.length} / ${tasks.length} 张`);
  console.log(`- 已更新文章数: ${updatedFileCount}`);
  console.log(`- 失败数量: ${failures.length}`);

  if (failures.length > 0) {
    console.log('\n以下图片未成功拉取（原占位符已保留）:');
    for (const f of failures) {
      console.log(`  - ${f.relFile} | ${f.key} => ${f.error}`);
    }
    process.exitCode = 1;
  } else {
    console.log('\n全部图片已本地化！建议运行 `npm run build` 验证构建与 WebP 优化。');
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
