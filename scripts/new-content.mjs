import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const type = args[0];

if (!['post', 'note', 'essay'].includes(type)) {
  console.error('用法: npm run new -- <post|note|essay> "标题" [--slug custom-slug]');
  process.exit(1);
}

let title = '';
let customSlug = '';

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--slug' && args[i + 1]) {
    customSlug = args[i + 1];
    i += 1;
  } else if (!title) {
    title = args[i];
  }
}

if (!title) {
  console.error('请提供标题，例如: npm run new -- post "我的新文章"');
  process.exit(1);
}

const now = new Date();
const yyyy = now.getFullYear();
const mm = String(now.getMonth() + 1).padStart(2, '0');
const dd = String(now.getDate()).padStart(2, '0');
const today = `${yyyy}-${mm}-${dd}`;

function slugify(input) {
  const ascii = input
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return ascii || `${type}-${today}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
}

const slug = slugify(customSlug || title);
const safeTitle = title.replace(/"/g, '\\"');

let targetPath = '';
let content = '';

if (type === 'post') {
  targetPath = path.join(rootDir, 'src', 'content', 'posts', slug, 'index.mdx');
  content = `---
title: "${safeTitle}"
description: "在这里写一句简洁的文章摘要。"
pubDate: ${today}
category: "技术"
tags: []
hasDemo: false
draft: true
---

在这里开始正文。本地图片可以直接放在同目录下，通过 \`![说明](./image.png)\` 引用。
`;
} else if (type === 'note') {
  targetPath = path.join(rootDir, 'src', 'content', 'notes', `${slug}.md`);
  content = `---
title: "${safeTitle}"
description: ""
pubDate: ${today}
stage: "seed"
tags: []
draft: false
---

先记下核心思路或代码片段，之后想到再回来完善。
`;
} else {
  targetPath = path.join(rootDir, 'src', 'content', 'essays', `${slug}.md`);
  content = `---
title: "${safeTitle}"
description: ""
pubDate: ${today}
tags: ["随笔"]
draft: false
---

记录当下的一点想法或有意思的事。
`;
}

if (fs.existsSync(targetPath)) {
  console.error(`文件已存在: ${targetPath}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.writeFileSync(targetPath, content, 'utf8');

console.log(`已创建 ${type}: ${path.relative(rootDir, targetPath)}`);
