# 舍利子的博客 · ruofeng.

基于 **Astro 5 + React + Tailwind CSS v4 + MDX** 构建的极简个人博客与数字花园。

- **色彩**：宣纸暖白（`#FAF9F6`）/ 炭黑深色（`#111110`）+ 朱砂淡红点缀（`#B8503A` / `#D6715B`）
- **交互**：微点阵呼吸 Canvas 背景、列表相邻降暗聚焦、MDX 内嵌 React 交互演示、Astro View Transitions
- **功能**：文章 / 数字花园笔记（🌱 刚记下 · 🌿 完善中 · 🌳 已沉淀）/ 随笔 / RSS（`/rss.xml`）/ 构建期自动生成 OG 分享卡片 / Giscus 评论

---

## 日常开发与预览

```bash
npm install
npm run dev
```

打开浏览器访问终端输出的地址即可实时预览；提交前可运行：

```bash
npm run check
npm run build
```

---

## 一键起稿

支持三种内容形态，标题包含中文时可通过 `--slug` 指定英文 URL：

```bash
# 新建正式文章（默认 draft: true，生成独立文件夹方便放本地图片）
npm run new -- post "React 并发渲染笔记" --slug react-concurrent-notes

# 新建数字花园笔记（默认 stage: seed）
npm run new -- note "CSS 容器查询备忘" --slug css-container-queries

# 新建生活随笔
npm run new -- essay "周末散步随记" --slug weekend-walk
```

---

## 配合 Obsidian 写作 & 本地配图

1. 在 Obsidian 中直接打开本仓库的 `src/content` 目录（或将整个仓库作为 Vault），即可把 Obsidian 当作可视化编辑器。
2. 正式文章使用文件夹模式（`src/content/posts/<slug>/index.mdx`），将截图直接粘贴到文章同目录，用相对路径 `![说明](./demo.png)` 引用，Astro 会在构建时自动优化图片，不再依赖外部图床。

---

## 开启 Giscus 评论

1. 在 GitHub 仓库 `hew007/hew007.github.io` 的 **Settings → Features** 中勾选 **Discussions**。
2. 前往 [giscus.app/zh-CN](https://giscus.app/zh-CN) 输入仓库名获取 `repoId` 与 `categoryId`。
3. 填入 `src/config/site.ts` 中的 `giscus` 配置即可生效。

---

## 部署到 GitHub Pages & 旧文章图片回填

- 仓库已内置 `.github/workflows/deploy.yml`：在 GitHub 仓库的 **Settings → Pages → Source** 中选择 **GitHub Actions**，之后推送到 `main` 分支即自动构建并发布到 `https://hew007.github.io`。
- **一键拉取并回填七牛云旧图片**：旧文章中的七牛云外链已预置为 `> 📷 待从七牛云回填图片：\`<key>\`` 占位提示。推荐使用内置的零依赖拉取脚本（支持“有域名直下”和“无域名走 S3 接口直下”，运行后记得执行 `npm run build` 验证图片优化）：
  ```powershell
  # 方式 A：如果控制台里还有可用域名（测试域名或自定义域名）
  $env:QINIU_DOMAIN="http://你的测试域名"
  # 私有空间额外加上 AK/SK（公开空间可省略）：
  # $env:QINIU_AK="你的AK"; $env:QINIU_SK="你的SK"
  npm run pull-qiniu

  # 方式 B：域名全过期了，直接用 AK/SK 走七牛云 S3 兼容接口直下
  $env:QINIU_AK="你的AK"
  $env:QINIU_SK="你的SK"
  $env:QINIU_BUCKET="你的空间名"
  # 可选：不填会自动查询，也可填 cn-east-1 / z0 / 华东 等
  # $env:QINIU_REGION="cn-east-1"
  npm run pull-qiniu
  ```
- 如果你已经把图片离线导出到了本地文件夹（如 `D:\qiniu-backup`），也可以用本地回填脚本：
  ```bash
  # 先预览匹配情况（不修改文件）
  npm run backfill-qiniu -- D:\qiniu-backup --dry-run

  # 正式复制图片到各文章目录并替换为本地相对路径
  npm run backfill-qiniu -- D:\qiniu-backup
  ```
