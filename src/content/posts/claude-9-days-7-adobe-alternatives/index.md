---
title: "小团队用 Claude 9 天写出 7 个 Adobe 开源替代品的观察"
description: "通过统计 ArtCraft 团队 7 个开源仓库 9 天内的 5,844 次 Git 提交，观察小团队借助 Claude 并行开发复杂桌面软件的边界、验证方式与局限性。"
pubDate: 2026-10-11
category: "AI"
tags: ["AI","独立开发"]
hasDemo: false
---

9月底，一个叫 ArtCraft 的团队在 GitHub 上放出了7个开源软件，分别对标 Photoshop、Illustrator、Premiere Pro 等 Adobe 的主力产品，全部用 Rust 从零写成，免费使用。

这个消息本身已经够吸引人了，更让我在意的是另一组数字。

我把这7个仓库的提交记录全部拉下来统计了一遍，它们都是9月30日到10月1日才建立的，到今天（10月9日）只过了9天，一共产生了5844次提交，其中3727次带有 Claude 的共同署名，占比约64%。

这是一套大部分提交都有 AI 参与的桌面软件，而且整个提交过程都公开在 GitHub 上，谁都可以去核对。

## 七个应用

先看这套软件包括什么。下表是官网列出的7个应用，对标的产品是我根据各仓库的描述和功能整理的，官方页面本身没有写 Adobe 的名字。

| 应用 | 对标 | 用途 | 状态 |
| --- | --- | --- | --- |
| PhotoCraft | Photoshop | 图像编辑 | 早期 alpha |
| VectorCraft | Illustrator | 矢量插画 | 开发中 |
| FilmCraft | Premiere Pro | 视频剪辑 | 开发中 |
| LightCraft | Lightroom | 照片管理与 RAW 冲洗 | 开发中 |
| PdfCraft | Acrobat | PDF 阅读、合并、拆分 | 早期 alpha |
| EffectCraft | After Effects | 动态图形与特效 | 开发中 |
| DesignCraft | InDesign | 排版与出版 | 开发中 |

这7个应用有几个共同点。它们都是原生桌面程序，不是 Electron 那种把网页包成桌面应用的做法，同时支持 macOS、Windows 和 Linux；除了 FilmCraft，其余6个还能编译成 WebAssembly，直接在浏览器里打开。每个应用都带命令行工具和 MCP 服务器，AI agent 可以直接操作它们。许可证是 MIT 或 Apache-2.0，商用也没有问题。

其中最受关注的是 PhotoCraft，GitHub 上已经有3万多个星标。它能打开和保存带图层的 PSD 文件，仓库 README 里说，在一组真实的 Photoshop 测试文件上，135个里面有134个能逐字节还原。

![配图](./img-01.jpg)

## 提交记录

要判断一个项目是不是 AI 写的，最直接的证据是 git 提交记录。用 Claude Code 写代码时，它默认会在提交信息末尾加一行 `Co-Authored-By: Claude ...`，标明这次提交有 Claude 参与，所以统计这一行，就能大致看出 AI 参与了多少。

![配图](./img-02.png)

从上图可以看到，前4天的提交里，八成以上都带 Claude 署名。项目公开以后，外部贡献者陆续开始提交代码，这个比例就降到了五六成。9天里一共出现了282个不同的提交者名字，其中有一个就叫"Claude"。

署名里还能看出用的是哪个模型。大约3960条署名写的是 Claude Opus 5.5，另外有少量的 Sonnet 5.5（150条）、Opus 4.8（48条）和 Fable 5.1（25条）。OpenAI 的 Codex 和 GitHub Copilot 也出现了，加起来121条，只是配角。

> 注意，共同署名只能说明这次提交有 AI 参与，具体里面有多少行是 AI 写的无法证明。64%是参与比例，不是代码占比，实际由 AI 生成的代码就无从得知，但根据实际使用AI的经验，大致可以推断占比也基本相同。

## 用 agent 小时排进度

比提交记录更值得关注的是 PhotoCraft 仓库里的一份文档 `docs/parity-estimate.md`（英文）。它评估 PhotoCraft 离 Photoshop 还有多远，计量单位不是人天，而是 Opus 5.5 的 agent 小时。

文档里有这样一段，我翻译一下：

> 这一轮会话用8个并行 agent，在几个小时的实际时间里完成了约70个菜单项和几个主要子系统，所以实际耗时约等于 agent 小时除以6。

按照这个换算，文档估计要做到95%的功能对等（视频和 AI 功能除外），还需要140到220个 agent 小时，也就是并行跑25到40个小时。

它给出的现状是这样的：截至10月3日，Photoshop 的625个菜单项全部接上了可用的命令；在170个真实 PSD 测试文件里，约111个能做到像素级一致，也就是65%左右；按主流工作流加权，整体功能对等约86%，算上 Adobe 的 AI 功能约75%。

这些数字都是项目自己评估的，没有第三方核实。文档自己也承认，菜单覆盖率会高估真实水平，因为很多命令只是近似实现。不过能看出来，这个团队排开发进度已经不太按人天算了，直接用 agent 的运行小时来估算。

仓库的组织方式也是为 AI 准备的。每个仓库根目录都有一份 `AGENTS.md`（英文），开头就写明这是"给 AI agent 和贡献者的指南"，6个仓库还有 `CLAUDE.md`。PdfCraft 的第一次提交，提交信息就叫 "one-shot first ver"，一次生成了208个文件。

## 需要冷静看待的地方

说了这么多数字，也要说清楚它现在还做不到什么。

第一，这些软件都还很早期。官网上的状态全是"early alpha"或"in development"，PhotoCraft 的 README 写得很直白：它还不能替代 Photoshop 做日常的专业工作，大约缺20个工具，排版和专业工作流还不够深，没有生成式 AI，也不兼容 Photoshop 插件。所以现在还不是卸载 Adobe 的时候，比较适合尝鲜和关注。

第二，有人质疑它的来路。社交平台 Bluesky 上有人说，这个项目是借助 AI 反编译 Adobe 软件做出来的，AI Weekly 的报道（英文）提到了这种说法，但没有证实。项目方的说法是"clean-room"（净室实现），只依据公开的规范和观察到的软件行为来写，不使用任何专有代码。目前我没有看到能证明反编译的证据，所以大家转发时，最好别把它说成"重写了 Adobe"。

第三，人的作用没有消失。提交记录里，大部分提交来自一两位核心开发者，再加上开源以后涌进来的几百位贡献者。PSD 的测试文件集是团队自己用 Photoshop 一个个做出来的，用来检验渲染结果对不对；AGENTS.md 里也规定了严格的分层架构和编码规则。AI 负责写，人负责定目标、定规则、做验收。

另外要说明，ArtCraft 背后是一家商业公司，主业是收费的 AI 图像和视频工具。这7个应用本身免费开源，但它们显然也有给公司品牌引流的作用。

## 为什么能这么快

我觉得，这件事能在9天里做到这个程度，很大一部分原因是目标特别清楚。

Photoshop 已经存在了三十多年，它有哪些菜单、每个快捷键是什么、PSD 文件长什么样、一个滤镜跑完应该是什么效果，这些都是现成的参考。团队要做的，是把这些既定规则整理成 AI 能读懂的规格，再准备一套能自动判断对错的测试，比如那170个 PSD 文件，渲染结果和 Photoshop 一比就知道对不对。

目标清楚、结果又能自动检验，这种活很适合拆给8个 agent 同时开工，人也不用一行行审代码。

顺着这个思路往下看，有两点比较明显的变化：

（1）成熟的商业软件会越来越容易被仿写。这个团队在 GitHub 上已经有41个仓库，除了 Adobe 的7个，还有对标 Excel、PowerPoint、AutoCAD、Pro Tools 的项目。接下来大概率会有更多团队，用类似的办法去做各种昂贵软件的开源替代品。写代码的成本降下来之后，软件公司真正难被替代的地方就会转移到代码以外，比如文件格式的生态、插件市场、云端服务，还有用户几十年的使用习惯。

（2）程序员的工作重心也会跟着调整。花在敲代码上的时间在减少，花在定义目标、设计测试、判断结果对不对上的时间在增加。代码写起来更容易了，知道“什么是对的”并把它变成自动化测试，反而更稀缺。

当然，这样做也有代价。9天里写出几千次提交，谁来长期维护？AI 写的代码，出了深层的 bug 由谁来修复？这些问题现在还没有答案，要等这些项目跑上一两年才知道。

目前它离替代 Adobe 还很远，不过能直观看到，一个小团队加上一群 AI agent，在一周多的时间里能把架子搭到什么程度。

## 参考链接

- [Crafting Apps 官网](https://getartcraft.com/apps)（英文）
- [storytold GitHub 组织](https://github.com/storytold)
- [PhotoCraft 仓库](https://github.com/storytold/photocraft)（英文）
- [PhotoCraft 功能对等评估文档](https://github.com/storytold/photocraft/blob/main/docs/parity-estimate.md)（英文）
- [AI Weekly 报道](https://aiweekly.co/alerts/photocraft-ships-rust-photoshop-clone-with-mcp-agent-server)（英文）
- [PetaPixel 报道](https://petapixel.com/2026/10/07/someone-rebuilt-free-open-source-versions-of-photoshop-premiere-and-lightroom-using-ai/)（英文）

---

*本文最初发布于知乎「萧若风」。*
