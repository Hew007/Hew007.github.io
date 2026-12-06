---
title: "Cloudflare 接手 TypeScript Rust 移植项目 tsrs 观察"
description: "观察由 AI Agent 零手写代码完成的 TypeScript Rust 移植项目 tsrs：为什么编译器特别适合交由 AI 移植，以及代码变便宜之后验证与维护的挑战。"
pubDate: 2026-10-21
category: "前端"
tags: ["JavaScript","工程化"]
hasDemo: false
---

今年7月，微软发布了 [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)（英文）。这一版用 Go 语言重写了编译器，官方说全量构建一般能快8到12倍。没想到才过三个月，又有人把它移植到了 Rust。这个项目就是 [tsrs](https://github.com/oxc-project/tsrs)。

先交代一下来龙去脉。tsrs 最早是美国公司 [Owner.com](http://Owner.com) 的内部项目，作者 Max Schwenk 在[一篇文章](https://building.owner.com/tsrs)（英文）里讲了经过。后来项目交给了 Oxc 团队维护（Oxc 是一套用 Rust 写的 JavaScript 工具链）。10月20日，Cloudflare 发文宣布[参与合作](https://blog.cloudflare.com/typescript-rust-port/)（英文），说 tsrs 比 TypeScript 7.0 最多快8倍、内存少70%。

除了性能数字，这个项目的写法也挺特别。作者说，整个项目从头到尾都是 AI agent 写的，用的模型是 Claude Opus 5.5，最多的时候有20多个子 agent 并行工作。他在文章里是这么说的：

> 我一行代码都没写。不是"几乎没写"，是零。

具体数字是这样的。Owner 公司的主仓库大约有3.7万个 TypeScript 文件，用 TS 7.0 跑类型检查（4 个检查线程）需要61.4秒、占36 GiB 内存；换成 tsrs 是8.75秒、6.1 GiB。线程开到默认的16个，还能降到4.24秒。

这件事能跑通，很大程度上因为编译器恰好是比较适合交给 AI 移植的那类软件。

平时不太放心让 AI 写大型项目，主要是很难判断它写得对不对。编译器比较特殊，它接近一个纯函数：输入是代码，输出是报错、推断出的类型和符号，同样的输入必须得到同样的输出。而且 TypeScript 官方本来就有一套巨大的测试集，tsrs 用到的一致性测试用例有15,197个。

这样一来，AI 每写一步，都可以拿官方编译器的输出逐字节对照，错了就改，不需要人来判断对错。作者列出的验证结果是：13,462个基线里，只有4个对不上，也就是99.97%一致；每晚还会自动生成20万个变异过的代码片段，拿去和官方实现对比；在公司 CI 里，Go 版和 Rust 版同时跑了一周，几万次运行，结果没有一次不一致。

当然，作者自己也说得很克制：

> 这些都不是证明。

所以 tsrs 现在还是实验阶段，`--init` 和 `--showConfig` 这些命令也还不支持。想试的话，可以这样装：

```bash
$ pnpm add -D tsrs
$ pnpm exec tsrs --noEmit
```

上面命令先把 tsrs 装成开发依赖，再跑一次只做类型检查、不输出文件的检查。注意，它是 TypeScript 的衍生项目，用 Apache-2.0 许可，README 里写明了"与微软无关联，也未获微软背书"。正式项目还是建议继续用官方编译器。

顺着这个原理再往前想一步。只要一个软件同时满足两个条件，一是有可以对照的参考实现，二是有大量现成的测试，那么"用 AI 把它移植到另一种语言"的成本就会变得很低。作者文章里还提到，10月中旬 Theo Browne 也发了一个 Rust 移植版，Bun 也推出了自己的类型检查器。一个编译器，一个月里出了好几个实现，这在以前是很难想象的。

我估计，以后"用什么语言重写"可能没那么难了，更实际的问题是谁来维护、谁来跟上官方的新版本。tsrs 的目标是对齐 TypeScript 7.1，做到100%一致。但官方每发一个版本，所有移植版都得重新追一遍。写代码的成本降下来以后，最花精力的反而变成了测试验证和持续维护。

对普通开发者来说，这件事最实际的影响是：类型检查会越来越快，大仓库每次几十秒的等待，可能很快就没有了。

来源：[Cloudflare Blog](https://blog.cloudflare.com/typescript-rust-port/)｜[GitHub: oxc-project/tsrs](https://github.com/oxc-project/tsrs)｜[The New Stack](https://thenewstack.io/cloudflare-rust-typescript-tsrs/)

---

*本文最初发布于知乎「萧若风」。*
