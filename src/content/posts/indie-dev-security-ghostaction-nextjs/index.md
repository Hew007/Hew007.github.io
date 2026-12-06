---
title: "密钥的生命周期：从 GhostAction 和 Next.js 漏洞说起"
description: "结合 GitHub GhostAction 供应链攻击与 Next.js 安全更新，分析开发者工作流中信任链条与密钥生命周期的风险及应对做法。"
pubDate: 2026-10-15
category: "安全"
tags: ["安全","独立开发"]
hasDemo: false
---

这一周，开发者圈子里出了两件安全事件。

第一件是 GitHub 上的 [GhostAction 攻击](https://blog.gitguardian.com/ghostaction-github-actions-supply-chain-attack-returns/)（英文）。10月8日到9日，攻击者用大约1,900个被盗的 GitHub 账号，向3万多个仓库推送恶意的 workflow 文件，目的是偷走 CI 里保存的密钥。

第二件是 Next.js 的[紧急安全更新](https://nextjs.org/blog/nextjs-security-update-october-14-2026)（英文）。官方修复了两个严重级别的远程代码执行漏洞，攻击者不需要登录，就能在服务器上执行代码。

这两件事看上去没有关系，一个是账号被盗，一个是框架有漏洞。但是，我仔细读了相关材料，发现它们背后是同一个问题。

## GhostAction 是怎么做的

先说第一件。

攻击的过程并不复杂。攻击者先拿到你的 GitHub 凭证，来源可能是泄露的个人访问令牌（Personal Access Token，简写 PAT），也可能是信息窃取木马收集的登录数据。然后，他以你的身份，通过 GitHub API 往仓库里提交一个文件，名字起得很正经，比如`github_actions_security.yml`或者`security-audit.yml`。

这个 workflow 会读取仓库里其他 workflow 用到的密钥名，把这些密钥取出来，用 curl 发到攻击者的服务器。10月份的新版本还会执行`git log -p --all`，把整个 git 历史扫一遍，找出曾经提交过的 AWS 密钥、GitHub 令牌和 AI 服务的 API key。

8月底到9月底那一波，攻击者一共拿到了2,577个密钥。排在前面的是 SSH 私钥和服务器凭证（446个）、Azure（218个）、Docker 镜像仓库（142个）、数据库（112个）、AWS（106个）。

GitHub 从10月9日开始拦截这个 workflow，10日和12日的两波攻击没有偷到东西。但是，8日和9日那一波已经执行了。

这件事里有个挺关键的细节：

> 10月的受害者中，有一部分在2025年9月和2026年8月也被攻击过。

GitGuardian 的判断是，攻击者很可能在重复使用上一轮没有被更换的凭证。他们还统计了一个数字：8月到9月那一波的772个受害仓库里，到10月5日为止，只有124个（16%）在公开历史里能看到清理的痕迹。

也就是说，不少人之前已经被偷过一次密钥，却一直没有撤销原本泄露的那把凭证。

## Next.js 的漏洞来自哪里

再说第二件。

这次 Next.js 修复的三个漏洞，有一个共同点：问题都不完全在 Next.js 自己的代码里。

`use cache`的远程代码执行漏洞，上游是 React 的一个安全公告；Server Actions 的拒绝服务漏洞，上游也是 React；图片优化接口的远程代码执行漏洞，官方说是"上游库的内存问题"，缓解方法是把`sharp`升级到0.35.5以上。

一个普通的 Next.js 项目，你自己写的代码可能只有几千行，但`node_modules`里有几百个包，其中还包括`sharp`这种带原生二进制的库。你信任 Next.js，Next.js 信任 React 和 sharp，sharp 又信任它底层的图像处理库。这一整条链上，任何一环出了问题，最后都会落到你的服务器上。

## 背后的原理：信任的链条

把两件事放在一起看，道理就清楚了。

现代开发者的工作，建立在一长串信任关系上。你信任 GitHub 保管你的代码，信任 Actions 运行你的构建，信任 npm 上的包，信任你几年前创建、早就忘了的那个令牌。

每一个信任关系，都相当于一把钥匙。平时容易出问题的，往往是钥匙的数量和寿命。

GhostAction 利用的是寿命。一个设置成"永不过期"的令牌，三年前为了某个脚本临时创建的，后来脚本不用了，令牌却一直有效。它在某次泄露里流出去以后，攻击者可以反复使用，你被攻击一次、两次、三次，只要不撤销，它就一直能用。

Next.js 的问题是数量。依赖越多，你间接信任的人就越多，其中任何一个人犯错，你都要承担后果。

所以，GitGuardian 特别强调了一句话。

> 只更换被偷走的密钥是不够的，必须找到并撤销让攻击者进入的那个 GitHub 凭证。

被偷走的密钥只是直接损失，如果没找出并撤掉当初让攻击者进来的那把凭证，隐患就一直还在。

## 可以做什么

从这个原理出发，能做的事情其实就两类：缩短钥匙的寿命，减少钥匙的数量。

下面是具体的做法。

**（1）升级 Next.js。**

先查看当前版本。

```bash
$ npm ls next sharp
```

上面命令会列出项目里实际安装的`next`和`sharp`版本。

然后升级到修复后的版本。

```bash
$ npm install next@16.4.1 # 16.4 版本线
$ npm install next@15.5.28 # 15.5 版本线
```

官方说，`use cache`那个漏洞没有临时缓解办法，即使你觉得自己没用到相关功能，也应该立即升级。

**（2）检查仓库里有没有陌生的 workflow。**

下面这段脚本会列出你名下所有仓库的 workflow 文件名，方便排查可疑文件：

```bash
$ for repo in $(gh repo list --limit 500 --json nameWithOwner -q '.[].nameWithOwner'); do
    gh api "repos/$repo/contents/.github/workflows" -q '.[].name' 2>/dev/null \
      | grep -E 'github_actions_security|security-check|security-audit' \
      && echo "请检查: $repo"
  done
```

上面脚本中，`gh repo list`取出所有仓库名，`gh api`读取每个仓库的`.github/workflows`目录，`grep`匹配这次攻击用过的三种文件名。

注意，匹配到了不等于中招，你自己也可能写过叫`security-audit.yml`的文件。要打开文件看内容，如果里面有把一堆`secrets`拼起来、再用 curl 发往某个 IP 地址的代码，那就是有问题的。

**（3）先撤销凭证，再更换密钥。**

如果确认中招，顺序很重要。先到 GitHub 的 Settings → Developer settings → Personal access tokens 页面，删掉不认识的、长期不用的令牌；然后再更换 workflow 里用到的每一个密钥。顺序反过来，攻击者可以用旧令牌再进来一次，把新密钥也偷走。

**（4）给每个令牌设置过期时间。**

尽量使用细粒度令牌（fine-grained PAT），它可以限定只访问某几个仓库、只有某几种权限。一个用途对应一个令牌，名字写清楚用途。在 Actions 里，能用自带的`GITHUB_TOKEN`就不要用个人令牌，并且在 workflow 里写明最小权限。

```yaml
permissions: 
 contents: read
```

上面配置表示，这个 workflow 只能读取仓库内容，不能写入。

**（5）锁定 Actions 的依赖。**

GitHub 在10月14日推出了 workflow 依赖锁文件（[workflow lockfiles](https://github.blog/changelog/2026-10-14-github-actions-workflow-lockfiles-in-public-preview)（英文），目前是公开预览），作用跟`package-lock.json`差不多，把用到的每个 action 锁定到具体的 commit。

```bash
$ gh extension install github/gh-actions-lock
$ gh actions-lock
```

上面命令先安装扩展，然后扫描`.github/workflows/`目录，生成`.github/workflows/actions.lock`文件。

需要说明的是，锁文件防的是第三方 action 被人篡改，防不住 GhostAction 这种"拿你的钥匙直接进门"的攻击。它解决的是数量问题，不是寿命问题。

**（6）留意下周的 Node.js 安全更新。**

Node.js 官方[预告](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)（英文），10月21日前后会给 26.x、24.x、22.x 三个版本线发布安全更新，最高级别是 HIGH。已经停止维护的版本，官方的说法是"每次都受影响"。

## 多想一步

最后，我想到一个更长远的问题。

这次被偷的密钥里，有一类是 AI 服务的 API key。以前开发者手里的钥匙，主要是服务器和云服务的；现在，几乎每个项目都多了几把 AI 服务的钥匙。而且，越来越多的 AI 编程助手和智能体（agent），本身就需要拿着你的 GitHub 令牌去提交代码、开 PR。

可以想象，未来一个开发者手里的钥匙，数量会比现在多得多，而且其中很多钥匙，是交给程序而不是交给人在用。如果还沿用"创建一次、永不过期"的习惯，攻击面只会越来越大。

这一周的两件事，提醒的其实是个日常习惯：当项目里用到的令牌和密钥越来越多，给每一把钥匙设好过期时间、定期轮换，比指望把它们全部藏好更稳妥。

---

*本文最初发布于知乎「萧若风」。*
