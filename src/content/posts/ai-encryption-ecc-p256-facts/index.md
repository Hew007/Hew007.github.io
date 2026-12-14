---
title: "AI 破解了互联网加密？把过去两周的事实和传闻理一遍"
description: "互联网加密没有崩盘，RSA 和后量子密码目前安全。梳理 2026 年 12 月初 AI 发现加密弱点风波的时间线、为何指向 P-256 椭圆曲线、N/3 传闻背后的安全强度含义，以及个人与基础设施的应对边界。"
pubDate: 2026-12-15
category: "AI"
tags: ["AI", "安全", "密码学"]
hasDemo: false
draft: false
---

最近（2026/12）网上都在传“AI 模型破解了加密算法”，不少人说得像明天网银和比特币就要归零一样。密码学到底发生了什么事，恐怕很多人和我一样云里雾里。

看了一圈资料和消息，我先把结论放前面：**互联网加密没有崩盘，RSA 和后量子密码目前都是安全的。** 真正发生的事，是经典加密的寿命被 AI 划去了一些，这就倒逼全网把原本五到十年的“换锁周期”，压缩到了几个月。

![AI 破解加密风波事件时间线、主流算法受影响状态与安全强度对比](./overview.svg)

## 一、不要被人云亦云带偏：不相干的两件事撞在了同一周

网上信息之所以一团糟，很大程度上是因为两件毫不相干的事正好撞在了一起。

11 月 30 日，Anthropic 公开了 4 篇关于格密码（后量子加密的数学基础）的论文。这只是理论推进，密码学界和美国国家标准与技术研究院（NIST）很快确认，它对现行标准不构成实际威胁。

真正拉响警报的，是另一件全程保密的事：Anthropic 和 OpenAI 在测试未发布的前沿模型时，各自独立发现了现行某类主流加密算法的底层数学弱点，并第一时间报告给了美国政府。两家公司在 12 月 5 日的联合声明里专门澄清：这次发现既与 11 月 30 日的格密码论文无关，也不影响 NIST 的后量子标准。

## 二、所有线索都指向 256 位椭圆曲线

目前，主流公钥加密算法主要有两种：椭圆曲线加密和 RSA 加密。截至目前，美国政府和两家 AI 公司都没有公开点名受影响的算法，没有公布技术细节。但把 12 月初这一周的公开动作拼在一起看，指向已经很清楚：

- **NSA 紧急指南（12 月 2 日）**：要求立即加速向后量子密码（PQC）过渡，并在资产盘点里把“除 P-384 和 P-521 之外的椭圆曲线”单拎了出来。
- **Chrome 和 Edge 设下硬死线（12 月 3–4 日）**：宣布从 2027 年 3 月 15 日起，停止信任证书链中包含 ECDSA P-256 CA 密钥（根证书或中间证书）的公共网站证书。
- **Firefox 调整优先级**：在无法使用后量子混合方案时，把 P-384 排到了 P-256 和 X25519 前面（目前尚未设定停信日期）。

浏览器只给大约 100 天缓冲期，在互联网历史上极为罕见。更关键的是它们推荐的临时替代方案：P-384 或 RSA-3072 / 4096。这也侧面印证了，此次风波高度指向 256 位椭圆曲线，而 RSA 并未中招。

顺带提一个容易被误读的细节：Chrome 和 Edge 这次强制拦截的只是公共信任链里的 CA 密钥，不影响企业内部自建的私有证书体系；网站自己的叶子证书用 P-256 也不会在 3 月 15 日直接报错，只是官方建议尽快一并迁离。

| 算法类型 | 常见用途 | 当前处境 |
| :--- | :--- | :--- |
| 256 位椭圆曲线（P-256 等） | HTTPS 证书、SSH、区块链签名 | 高危嫌疑（未官宣），Chrome/Edge 限期停信 P-256 CA |
| P-384 / RSA-3072 / RSA-4096 | 高安全级证书、代码签名 | 目前安全，浏览器认可的短期过渡方案 |
| NIST 后量子标准（ML-KEM / ML-DSA） | 新一代抗量子密钥交换与签名 | 明确未受影响，全行业迁移的最终目标 |
| 对称加密（AES-256 等） | 数据加密存储与传输正文 | 完全不受影响，底层数学体系不同 |

## 三、从“烧开海洋”到“烧开一个湖”：到底有多危险？

关于这个弱点把安全强度拉低了多少，圈内目前流传最具体的一种说法是：新算法把 N 位椭圆曲线密钥的安全性，从 N/2 位降到了 N/3 位。

**注意：这个数字尚未获得官方证实，目前仍属于行业传闻。** 但它恰好能把过去十几天里所有看似矛盾的现象串起来。

以互联网最常用的 P-256 为例，过去认为它的安全强度是 128 位（256 / 2）。如果按 N/3 计算，它的安全强度就会跌到 85 位（256 / 3）。

安全强度是对数刻度，位数每少 1 位，破解难度就减半。从 128 位降到 85 位，少了 43 位，意味着暴力破解的计算量下降了 2<sup>43</sup> 倍——大约 8.8 万亿倍（13 个数量级）。这是什么概念？

- **128 位**：暴力破解所需的能量，足以烧开地球上所有的海洋，物理上几乎不可能。
- **85 位**：破解所需的能量，降到了大约烧开一个湖泊。依然是天文数字，但已经从“绝对不可能”变成了“理论上做得到”。

这里补充一个趣味对照：破解同样位数的 RSA 公钥，所需能量比椭圆曲线少得多——一个 745 位的 RSA 公钥，大约只相当于烧开一个标准游泳池。这也是为什么椭圆曲线凭借“密钥短、算得快”流行起来，而目前被认为安全的 RSA 密钥长度已经提高到了 3072 位或 4096 位。

至于“烧开一个湖”要花多少钱，数学家 John D. Cook 博士做过粗略估算：取决于硬件效率，算力和电费成本平均在 1 亿美元左右，波动范围大约在 1000 万美元到 10 亿美元之间。

## 四、我们该焦虑吗？

理解了这个成本门槛，各方看似矛盾的表态就全说得通了。

**普通个人用户目前无需恐慌。** 美国政府（ONCD/NSA/CISA）评估此次发现“不构成即时且广泛的威胁”，因为花上千万美元去解一个普通人的加密流量完全不划算。以太坊研究员 Justin Drake 也明确安抚散户：资产低于 1000 万美元的小钱包目前无需操作，眼下最该防的反而是借机行骗的加密货币钓鱼链接。

**但对基础设施和高敏数据来说，1000 万美元的门槛已经低到不可接受。** 签发全网证书的 CA 根密钥、管理巨额资产的跨链桥和托管钱包，以及可能被“现在截获、以后再解密”的机密通信，不能按单条数据的价值去算账。

这也是为什么浏览器要紧急清退 P-256 CA，同时推荐先切到 P-384（按 N/3 算，384 / 3 = 128 位，刚好回到原来的安全基准）。

不过，P-384 只是临时救火。12 月 2 日 NSA 紧急公告真正催促的，是立刻加速迁移到后量子密码（PQC）——因为 P-384 和 RSA 同样扛不住未来的量子计算机，而 NIST 的后量子标准靠的是另一套数学体系，这次完全没有受影响。

## 五、真正该警惕的，是未来

如果只看今天，这像是一次有惊无险的预警。但行业真正紧张的，是密码学里一条从未失效过的铁律：**攻击只会越来越强，不会变弱。**

既然两家 AI 实验室能各自独立撞出同一个数学弱点，其他研究机构迟早也能复现。今天如果真是 N/3，明天 AI 会不会继续优化算法，把它推到 N/4 甚至更低？没人敢赌。

过去很多年，企业界总觉得实用化量子计算机还早，2030 年甚至 2035 年再换加密来得及。这次事件彻底打破了这个缓冲预期——提前敲响经典加密丧钟的，未必是造价高昂的量子硬件，而可能是越来越擅长跨学科数学联想的 AI。

它没有造成现实灾难，但它确实划出了一条分水岭：持续几十年的密码安稳期结束了，对互联网基础设施和加密货币网络来说，一场漫长且紧迫的“全网换锁”，已经提前开始。

---

### 参考资料

- [Joint statement from Anthropic and OpenAI on recent advances in cryptography](https://www.anthropic.com/news/joint-statement-cryptography)（Anthropic & OpenAI，2026 年 12 月 5 日）
- [Joint Statement on Recent Advances in Cryptographic and Cybersecurity Capabilities](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities)（白宫 ONCD、NSA 与 CISA 联合声明，2026 年 12 月 2 日）
- [NSA Advises Immediate Transition to Post-Quantum Cryptography to Protect National Security Systems](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/)（NSA，2026 年 12 月 2 日）
- [NIST Statement on Implications of Recent Research on Cryptographic Security](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security)（NIST，2026 年 12 月 3 日）
- [Keeping HTTPS Connections Safe in Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/)（Google Chrome 安全博客，2026 年 12 月 3 日发布，12 月 11 日更新）
- [Cryptography rumors are getting more specific](https://www.johndcook.com/blog/2026/12/05/dlp-attack/)（John D. Cook，2026 年 12 月 5 日）
- [Measuring cryptographic strength in liters of boiling water](https://www.johndcook.com/blog/2025/09/02/cryptographic-strength/)（John D. Cook，2025 年 9 月 2 日，“烧开海洋 / 湖泊 / 游泳池”能量换算来源）
