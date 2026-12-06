---
title: "用 700 行 TypeScript 复现 Agent 离线“做梦”记忆系统"
description: "梳理 Anthropic 关于 Agent 记忆分层与离线整理（Dreaming）的实验结论，并用约 700 行 TypeScript 复现一个零向量库依赖的最小实现。"
pubDate: 2026-11-08
category: "AI"
tags: ["AI","Agent","JavaScript"]
hasDemo: false
---

11 月 6 日，Anthropic 的 Lance Martin 发了一篇文章 [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory)，今天我简单梳理了他们在 Agent 记忆这件事上的实验和结论以及复现 Demo。

这里面有一个有趣的对比：同样是玩宝可梦红（Pokémon Red），Claude 3.7 Sonnet 在游戏过程中建了 **225 个文件夹、413 个记忆文件**，每场战斗、每个道具、每个 NPC 都单独记一份，结果只拿到 **1 个道馆徽章**；而另一个对照配置（Fable 5）只维护了大概 **9 个文件**外加一份 `global.md`，却拿到了 **4 个徽章**。记的东西越多，表现反而越差，问题不在记了多少，而在记下来之后有没有经过整理。

下面结合 Anthropic 这篇文章和我写的一个复现 Demo，简单聊三件事：

1. Anthropic 是怎么给 Agent 记忆分层的；
2. 他们提出的 **dreaming（离线记忆整理）** 到底在做什么；
3. 怎么用约 700 行 TypeScript 写一个能跑的最小实现，以及我在写代码时踩到的几个真坑。

## 记忆是什么

先对齐一下定义。Anthropic 原文里说的 Agent 记忆，指的是：**Agent 从过往经验（与用户的对话、执行过的任务）中获得的持久知识，在后续会话中以 context 的形式存在。**

这里明确排除了三种常被混在一起的概念：训练阶段的权重更新属于模型训练，不是运行时记忆；单次会话内的上下文学习（In-context learning）关掉窗口就没了，还不算持久记忆；上下文压缩（Context compaction）只是长对话快超长时把前文压成摘要用来省窗口，也不是跨会话的知识沉淀。

## 四层结构

如果把 Agent 的记忆全部平铺在一个文件夹或者塞进同一个向量库里，很快就会变成垃圾场。Anthropic 这篇文章把记忆从底向上分成了四层：

![配图](./img-01.png)

*Agent 的记忆分层*

| 层级 | 目录/文件对应 | 核心定位 | 优势与代价 |
| --- | --- | --- | --- |
| 第 1 层：Transcripts（原始记录） | `transcripts/` | 只追加（Append-only）的原始对话与事件日志 | 最真实，是所有上层记忆的事实来源（Ground Truth）；但体量太大，没法直接塞进上下文。 |
| 第 2 层：Memory Notes（记忆笔记） | `notes/` | Agent 在交互中动态写下的带标签笔记 | 记录快、粒度细；但受限于单次会话视角，容易出现重复或局部偏差。 |
| 第 3 层：Memory Representations（知识表征） | `wiki/` | 按主题组织的 Markdown Wiki 页面，彼此交叉引用 | 结构清晰，适合按需检索阅读；需要定期维护合并。 |
| 第 4 层：Injected Context（常驻注入上下文） | `MEMORY.md` | 每次新会话启动时自动加载到 System Prompt 的顶层索引 | 随叫随到；但寸土寸金，一旦写错会污染后续所有对话。比如 Claude Code 会把它严格限制在前 200 行 / 25 KB 以内，只放核心摘要和指向 Wiki 的链接。 |

## 边干活边记笔记的问题

很多 Agent 框架的做法是给模型挂一个 `save_memory` 工具，让它一边干活一边自己决定记什么。Anthropic 在实验里发现，这种“实时写记忆”有三个硬伤：

首先，它会分散主任务注意力。Agent 正在修一个复杂的 Bug，同时还要分心总结刚才的操作写进笔记，两边都容易受影响。其次，错误笔记会滚雪球。在宝可梦实验里，Agent 还没走出月见山（Mt. Moon），就在笔记里写下了 `Mt. Moon: DONE`，后面的会话读到这条错误记录，直接导致路线规划全部乱套。最后，单次对话看不见跨会话的规律。如果用户在连续三次会话里都纠正了同一个代码风格问题，实时笔记往往只是记三条孤立的流水账，提炼不出“用户偏好某种代码规范”的整体结论。

## Dreaming：离线整理记忆

既然边干活边记笔记容易出错，自然的思路就是把“干活”和“整理记忆”拆开。

Anthropic 在文章里把这个离线整理过程叫做 **dreaming（做梦）**，名字借用了神经科学里睡眠巩固记忆的概念，也呼应了 UC Berkeley 提出的“sleep-time compute”（利用空闲算力离线整理上下文）。

![配图](./img-02.png)

*Dreaming 做的三件事*

在两次用户会话之间的空闲期，后台启动一个专门的 Dreaming 进程，回看第 1 层的原始 transcripts，做三件事：

1. 核对事实与查漏补缺（Fact-checking & gap-filling）：拿现有的 notes 去和原始 transcripts 对账，如果笔记和原始对话冲突，一律以原始对话为准修正笔记，同时把对话里漏记的重要事实补进笔记。
2. 归类整合成 Wiki（Organization）：把零散、碎片的 notes 按主题合并成结构化的 wiki 页面，清理过时或重复的条目。
3. 压缩生成顶层索引（Compaction）：基于最新的 Wiki 重新生成一份极简的 MEMORY.md（比如控制在 15 行 / 2000 字符以内），供下一次会话直接加载。

这样做的好处就是：主对话里的 Agent 不用再为维护知识库分心，错误记忆也能在“睡一觉”之后被原始日志纠正。代价则是多花了一份后台 Token 成本，而且记忆更新有延迟——刚聊完的新设定，得等做完梦之后才会写进顶层 MEMORY.md。

## 实验数据

Anthropic 原文里列了三组实验数据，可以对照着看这套机制的效果：

### 1. CL-Bench 数据库任务表现

在需要跨会话积累领域知识的 CL-Bench 数据库基准测试中，加入记忆机制前后的得分对比如下：

![配图](./img-03.png)

| 模型版本 | 无记忆基线得分 | 开启记忆后得分 | 关键实验发现 |
| --- | --- | --- | --- |
| Opus 5 | 0.564 | 0.828 | 强模型能自主、高频地利用记忆大幅提分；但如果强行加上“只准记录失败教训”的死板限制，收益反而暴跌 0.234。 |
| Opus 4.7 | 0.383 | 0.700 | 在跨任务经验复用上展现出接近翻倍的提升。 |
| Sonnet 4.6 | 0.330 | 0.364（默认） / 0.641（加引导） | 默认状态下查阅记忆的比例不到 50%（而 Sonnet 5 达到 90%）；在 Prompt 中明确要求“先读记忆并核实”后，分数直接跃升至 0.641。 |

从这组对比能看出来，对于能力强的模型，告诉它记忆的“目的”就够了，不要把记录格式限制得太死；而对于稍弱或不太主动查记忆的模型，需要在 Prompt 里明确要求它先查记忆再动手。

### 2. 宝可梦月见山跳台实验（Mt. Moon）

在走出月见山到达华蓝市（Cerulean City）的 3,000 步测试中，Dreaming 组在第 1,935 步成功抵达华蓝市；原始实时记忆组在单向跳台处连续掉下去 3 次后直接放弃了（原话是“我打算停下来……我已经从同一个跳台掉下去三次了”）；无记忆组则全程没能走出月见山。

### 3. Stainless 超大文档库问答（35 万文件 / 约 4.2 亿 Tokens）

面对 25 道测试题，随着会话轮次增加，后台不断把检索到的知识沉淀进 Wiki：纯靠读 Wiki 回答的准确率从第 2 轮的 13% 涨到第 128 轮的 48%；Wiki 与搜索结合时准确率达到 54%–61%（高于纯搜索的 53%），同时平均每道题省下约 20,000 Tokens 的检索开销。不过在一组未做有效压缩的对照组里，10 篇共 115 KB 的源文档生成了 203 KB 的 Wiki，膨胀了 1.77 倍，说明没有删减和提炼的记忆反而会越存越重。

## TypeScript 实现

看懂了原理，我让 Claude 帮我写了一个不依赖任何向量数据库、纯靠本地文件系统的最小复现项目 [Hew007/agent-dreaming-demo](https://github.com/Hew007/agent-dreaming-demo)。全部代码加上注释一共 **700 行左右**。

### 1. 目录与四层存储一一对应

存储目录直接映射前面的四层结构：

```text
memory-data/
├── transcripts/        # 第 1 层：每次会话的原始 JSONL 对话日志（只追加）
├── notes/              # 第 2 层：会话中通过工具实时记下的零散笔记
├── wiki/               # 第 3 层：Dreaming 整理出的按主题分类 Markdown
└── MEMORY.md           # 第 4 层：每次新会话自动注入 System Prompt 的精简索引
```

在普通对话阶段，Agent 只有三个极简工具：`write_note`（记笔记）、`read_memory`（读 Wiki 或笔记）和 `search_transcripts`（搜原始日志）。

### 2. 核心 Prompt 设计

首先，主对话的 `systemPrompt` 里专门加了一条规则，要求用户当前说的话和记忆冲突时无条件听用户的：

```ts
const systemPrompt = `你是一个拥有分层记忆系统的助手。
以下是你的常驻记忆索引（MEMORY.md）：
${memoryIndex}

注意：
1. 如果索引里提到了相关的 wiki 路径，请先调用 read_memory 读取详情。
2. 用户在当前对话中明确表达的新事实或指令，优先级永远高于已有记忆。`;
```

其次是离线 Dreaming 阶段的审查 Prompt。为了让修改可追溯，我要求模型输出结构化的 JSON 操作指令（{"ops": [...]}），并且**每一条新增或修改都必须附带来自原始对话的原文引用（evidence）**：

```ts
const reviewRes = await llm.chat([
  {
    role: "system",
    content: `你是后台记忆整理进程（Dreaming）。
请对比【原始对话记录】与【现有笔记/Wiki】，输出 JSON 格式的更新操作 {"ops": [...]}。
每条更新必须包含 evidence 字段，原样引用支持该结论的用户原话及 session 编号。`
  },
  { role: "user", content: dreamInput }
]);
```

### 3. 写代码时踩到的 3 个工程真坑

把论文思路变成能跑的代码时，有三个细节如果不处理，记忆很快就会坏掉，这些问题后来都在这个 Demo 里修掉了：

1. Dreaming 审查时只能喂用户消息（User Messages），不能喂 Assistant 自己的回复。一开始我把完整对话全喂给了 Dreaming，结果模型在上一轮对话里随口猜了一句未证实的结论，下一轮做梦时，Dreaming 居然把 Assistant 自己说的话当成“事实证据”写进了 Wiki。只提取 User 的原话作为事实源，才能斩断幻觉的自我强化。
2. Session 编号必须由代码硬注入，不能让 LLM 自己填。如果让模型自己去上下文里找当前是第几个 Session，它经常会编造出 `session-001` 这种笼统的编号，必须在代码拼接日志时，把 `[session-003]` 直接加在每一行文本前面。
3. 顶层索引需要做路径校验，同时接受跨会话延迟。模型生成 `MEMORY.md` 时，偶尔会写出指向不存在文件的 Markdown 链接（比如把 `wiki/project.md` 写成 `wiki/projects.md`），落盘前必须用代码校验一遍实际存在的 Wiki 文件名。另外，当用户在对话里改口（比如更换包管理器），当次对话靠 System Prompt 的“当前说法优先”就能答对，但如果立刻开启一个全新的 Session 且还没跑 Dreaming，新 Session 读到的旧 `MEMORY.md` 依然是旧信息，只有跑完 Dreaming 刷新了 `MEMORY.md`，新认知才会在后续所有新会话里生效。

### 4. 真实运行效果（DeepSeek 实测）

我用 `deepseek-chat` 在这个 Demo 里跑了一组完整的五轮测试：前两轮告诉它项目用 pnpm，到了 session-003 告诉它迁移到了 bun，先不触发做梦直接开 session-004 提问，最后跑一次 dreaming 再开 session-005 提问（这是过程日志，图中为电脑真实日志）：

```
[session-003] User: 我们的包管理器今天正式从 pnpm 迁移到 bun 了，以后装依赖都用 bun。
[session-003] Assistant (调用 write_note): 好的，已记录项目包管理器迁移至 bun。

--- 此时未运行 Dreaming，MEMORY.md 仍显示使用 pnpm ---

[session-004] User: 现在给项目装个新依赖用什么命令？
[session-004] Assistant: 根据记忆索引，项目使用 pnpm，你可以使用 `pnpm add <pkg>`。

--- 触发后台离线整理：npm run dream ---
[Dreaming] Step 1: 核对 transcripts，发现 session-003 用户明确声明迁移至 bun，修正 notes...
[Dreaming] Step 2: 更新 wiki/tech-stack.md...
[Dreaming] Step 3: 重新生成 MEMORY.md 索引（校验链接通过）

[session-005] User: 现在给项目装个新依赖用什么命令？
[session-005] Assistant: 项目已从 pnpm 迁移到 bun，请使用 `bun add <pkg>` 或 `bun install`。
```

![配图](./img-04.png)

可以看到，做完梦之后，原本残留在顶层索引里的过时记忆被彻底清理，新的 session-005 一上来就能给出准确回答。

## 写完之后的一点体会

以前做 Agent 时，习惯把记忆直接当成对话循环里的一个 Tool Call 来写；写完这个 Demo 之后，我觉得更合理的形态是把记忆维护拆成后台异步的任务，主 Agent 只管快速消费整理好的上下文。

另外，基于文件的四层架构有个很实际的好处：只要第 1 层的原始日志（Transcripts）只追加不修改，哪怕上层的 Wiki 或索引因为某次 Prompt 调整被写乱了，随时都可以重跑一遍 Dreaming 从头重建，不像向量库改坏了那样难以回滚。

当然，并不是所有 Agent 都需要做梦。Dreaming 要额外消耗 Token，而且有异步延迟，如果你的 Agent 只是做单次文档翻译或表单提取，用不上这套机制；只有在需要长期陪伴用户、跨几十上百次会话积累项目上下文的 Coding Agent 或个人助手上，定期离线整理记忆才有意义。

这个复现项目的完整 ~700 行 TypeScript 代码放在 GitHub 仓库 [Hew007/agent-dreaming-demo](https://github.com/Hew007/agent-dreaming-demo)，零向量数据库依赖，支持配置 DeepSeek、OpenAI、Anthropic 或直接使用内置的离线 Mock 模式跑通。

---

*本文最初发布于知乎「萧若风」。*
