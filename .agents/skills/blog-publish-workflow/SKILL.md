---
name: blog-publish-workflow
description: >-
  End-to-end editorial, preflight, build, publish, and cross-platform distribution
  workflow for 若风的博客 (hew007.github.io). Use whenever the user adds a new blog
  post/note/essay, edits an existing article, asks to review/de-AI a draft, checks
  if a post is ready to publish, builds and pushes to GitHub Pages, or adapts a
  blog post for X (X Article + quote tweet), WeChat Official Account (公众号), or
  Zhihu (知乎).
---

# 若风的博客 · 发布与多平台分发工作流

以本地博客仓库 `D:\works\my-projects\hew007.github.io` 作为**唯一主源（Source of Truth）**，把「进稿 → 体检审稿 → 本地构建校验 → 推送上线 → 拆发 X / 公众号 / 知乎」固化为标准闭环。

## 目录与资产约定

- **博客仓库根目录**：`D:\works\my-projects\hew007.github.io`
- **内容集合**：
  - 长文专题：`src/content/posts/<slug>/index.md`（含交互 React 组件时用 `index.mdx`）
  - 数字花园笔记：`src/content/notes/<slug>.md` 或 `<slug>/index.md`
  - 生活随笔：`src/content/essays/<slug>.md` 或 `<slug>/index.md`
- **文章配图**：直接放在同文章目录下，使用语义化英文文件名（如 `cover.jpg`、`overview.svg`、`architecture.png`），以相对路径 `![说明](./filename.jpg)` 引用，构建时由 Astro 自动优化为 WebP。
- **跨平台分发草稿与封面图暂存目录**：`D:\works\my-projects\blog-promo\`（不纳入博客 git 仓库）。

## 标准发布五步走

### 1. 进稿与结构规范
- 保持作者原文观点与口吻，不擅自大幅改写（除非用户明确要求改写或去 AI 味）。
- Frontmatter 必须匹配 `src/content.config.ts`：
  - `posts` 必填：`title`、`description`、`pubDate`（`YYYY-MM-DD`）、`category`、`tags`、`hasDemo`、`draft`。
  - 优先复用站点已有 `category`：`AI`、`前端`、`React`、`Vue`、`JavaScript`、`Web API`、`工程化`、`安全`、`DevOps`、`运维`、`测试`、`独立开发`、`博客`。
- 去掉正文顶部重复的 `# H1`（Astro 模板已用 `title` 渲染 `<h1>`）和结尾的 `(完)`。
- 文末参考资料统一使用 `---` 后接 `### 参考资料` 和无序外链列表。
- 若使用本地 SVG 配图：确保显式背景与直接十六进制色值（避免 `var()` / `light-dark()`）并指定 CJK 字体回退，必要时栅格化检查渲染效果。

### 2. 自动预检与人工审稿
- 先运行预检脚本：
  ```powershell
  Set-Location 'D:\works\my-projects\hew007.github.io'; npm run preflight -- <slug或文件路径>
  ```
- 结合 [文风与去 AI 味清单](./references/editorial-style.md) 做人工复核：
  - 检查错别字、日期一致性、前后文口径是否自洽；
  - 检查是否有高频 AI 套话、空洞升华词或重复举例；
  - 检查正文是否误留原始 `$N$` / `$2^{43}$`（本站 `.md` 未启用 KaTeX，需改纯文本或 `<sup>`）；
  - 若用户说“先加一下 / 等会儿我再改”，**只做本地校验，严禁提交或推送**。

### 3. 本地构建与 OG 卡片校验
- 在 Windows 沙箱中执行 `astro check` / `astro build` 时，如遇 `EPERM` 创建 Astro 配置目录，设置 `ASTRO_TELEMETRY_DISABLED=1` 与临时 `APPDATA` 后运行：
  ```powershell
  Set-Location 'D:\works\my-projects\hew007.github.io'
  $env:ASTRO_TELEMETRY_DISABLED = '1'
  $env:APPDATA = '<scratch_dir>'
  npm run check
  if ($LASTEXITCODE -eq 0) { npm run build }
  ```
- 校验门槛：
  1. `astro check` 必须 `0 errors`；
  2. `astro build && pagefind --site dist` 必须退出码 `0`；
  3. 抽检生成的 `dist/posts/<slug>/index.html`，确认图片路径、目录（TOC）与参考资料均正确渲染；
  4. **视觉检查 OG 分享卡片**：用 `read_file` 查看 `dist/og/posts/<slug>.png`，确认标题两行内完整展示、无错位或尴尬截断。

### 4. 提交、推送与自动收录
- 仅在用户明确确认后执行 `git add`（只暂存目标文章及相关改动，核对 `git status --short`）与 `git commit`。
- `git push` 单独执行；推送至 `main` 后，GitHub Actions（`.github/workflows/deploy.yml`）会自动构建部署 GitHub Pages，并在部署成功后通过 `scripts/ping-indexnow.mjs` 自动向 IndexNow 推送本次新增/更新的 URL（通知 Bing / Yandex 等引擎加速收录）。
- 如为重要长文且希望 Google 更快收录，可在回复末尾顺带附上该文章的正式 URL，方便用户在 Google Search Console 一键请求编入索引。

### 5. 多平台拆写（按需触发）
当用户要求将已发布文章拆写到其他平台或制作封面图时，先读取 [多平台拆写规范](./references/distribution-templates.md)，严格遵循各平台受众与禁忌（尤其是公众号/知乎去 X 语境、封面图尽量无字、转发贴零营销味）。

## 自进化与防膨胀纪律

- **红线（防暗改）**：未经用户在当轮明确同意，严禁在执行文章写作/发布任务时顺手修改 `SKILL.md`、`references/` 或 `scripts/preflight-post.mjs`。
- **按需查重与提议时机**：平时顺利发布**不读取** `./references/evolution-log.md`（零上下文开销）。仅当用户在某轮明确纠偏、或暴露工具盲区且具跨篇复用价值时，才按需打开 `evolution-log.md` 查重，并在当轮改妥稿件的回复末尾附 **1 句话提议**（平时保持静默）：
  - **单篇临时偏好** → 不记录。
  - **首次出现的通用规律** → 提议记入 `evolution-log.md` 观察池（上限 15 条，满额淘汰最旧未触发项）。
  - **观察池已有同类项（累计 ≥ 2 次）、用户明确说“以后都这样 / `/learn`”、或确定性工程 bug** → 提议正式晋升；晋升或被否决后立刻从观察池删除。
- **脚本 vs 文档分工（防误报）**：低误报的确定性检查（字段、断图、OG 标题超宽、原始 `$...$`、极固定套话）进 `scripts/preflight-post.mjs`；需结合语境拿捏的文风与脱敏判断留在 `references/`。
- **防膨胀与冲突覆盖**：晋升新规则前先扫视旧条款，若口味演进导致新旧冲突则**直接覆盖旧条款**，合并优于追加；已脚本自动化的规则从文档移除。修改 Skill 后必须运行 `npm run preflight -- --check-skill` 校验篇幅预算（`SKILL.md ≤ 120 行`、`editorial-style.md ≤ 80 行`、`distribution-templates.md ≤ 80 行`、`evolution-log.md` 观察池 `≤ 15 条`），并以独立 `chore(skill): ...` 提交，不混入文章 commit。
