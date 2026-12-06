---
title: "Windows 下跑通 Claude Code 和 Codex 实操指南"
description: "在 Windows PowerShell 环境下安装并登录 Claude Code 和 Codex，通过一个最小练习跑通“读项目、改文件、跑命令”并完成结果验收。"
pubDate: 2026-11-01
category: "AI"
tags: ["AI","Agent","工程化"]
hasDemo: false
---

上一篇[同时使用 Codex 和 Claude Code 半年后的几点经验](/posts/codex-and-claude-code-first-lesson)讲了 Agent 和聊天 AI 的区别。这次直接在 Windows 电脑上把 Claude Code 和 Codex 装起来，各自跑通一个小任务：让它们读目录、改文件、跑命令，再自己把结果验收一遍。

> 本文安装信息核对于 2026 年 11 月。两个工具更新很快，命令和账号权益以链接中的官方页面为准。文内界面配图为流程示意，实际界面可能不同。

如果账号、网络和 Git 已经准备好，整个过程大概需要 30 分钟。

- **适合谁：** 会一点代码、没用过命令行 Agent 的开发者，尤其是 Windows 用户。
- **做完你会：** 把两个工具装好并登录；各自跑通一次“读项目、改文件、跑命令”，学会自己核对改动和复跑结果，并了解几个常见环境报错的处理方式。

## 一、准备一个练习环境

先确认两个账号都具备相应工具的使用权限，并能正常登录。

Claude Code 可以通过符合条件的 Claude 订阅或 Console 账号等方式使用；Codex 的可用入口和额度取决于账号方案。价格和权益容易变化，动手前可以分别查看 [Claude Code 账号说明（英文）](https://code.claude.com/docs/en/quickstart)和 [Codex 方案说明（英文）](https://learn.chatgpt.com/docs/pricing)。

下面统一使用 **Windows PowerShell**，先不引入 WSL，也不用 npm 安装，省去额外配置 Node.js 依赖的步骤。

从开始菜单打开 PowerShell（提示符通常以 PS 开头），下面代码块里的命令都可以直接复制执行。

![配图](./img-01.png)

如果还没装 Git，先执行：

```powershell
winget install --id Git.Git
```

装完后关掉终端重开一个，检查版本：

```powershell
git --version
```

打印出版本号后再继续。没有 winget 的电脑，可以从 [Git for Windows 官网（英文）](https://gitforwindows.org/)下载安装。

然后在用户目录下建两个练习文件夹，方便分别检查两个工具的改动：

```powershell
cd $HOME
mkdir agent-demo
cd agent-demo
mkdir claude-demo
mkdir codex-demo
```

## 二、装好 Claude Code

在 PowerShell 中执行官方安装命令：

```powershell
irm https://claude.ai/install.ps1 | iex
```

安装过程可能不会显示下载进度条，等命令跑完就行。装好后新开一个 PowerShell 窗口，检查版本：

```powershell
claude --version
```

看到版本号就说明终端已经能找到 Claude Code；如果想进一步排查环境状态，可以运行 `claude doctor`。安装方式和环境要求见 [Claude Code 安装文档（英文）](https://code.claude.com/docs/en/setup)。

接着进入它的练习目录，先留一个空的 Git 提交作为起点：

```powershell
cd "$HOME\agent-demo\claude-demo"
git init
git commit --allow-empty -m "chore: 第一个Agent任务"
```

如果 Git 提示没有配置姓名或邮箱，先按文末排错部分配置好，再重新提交。

然后启动：

```powershell
claude
```

首次运行时按提示在浏览器里完成登录。回到终端后，先发一句：

> 介绍一下当前目录里有什么。只读取和说明，先不要创建或修改文件。

空目录里没有业务代码很正常，这一步主要是确认它确实在读我们刚建好的目录。

![配图](./img-02.jpg)

## 三、装好 Codex

新开一个 PowerShell 窗口，执行：

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

这条命令会通过新的 PowerShell 进程运行官方安装脚本。官方 Windows 部署文档也提供了独立安装器的[下载和执行方式（英文）](https://learn.chatgpt.com/docs/enterprise/windows-deployment)。

安装结束后重开终端，检查版本：

```powershell
codex --version
```

出现版本号后，进入另一个练习目录并做一次空提交：

```powershell
cd "$HOME\agent-demo\codex-demo"
git init
git commit --allow-empty -m "chore: before first agent task"
```

然后启动：

```powershell
codex
```

首次运行选择 **Sign in with ChatGPT**，按提示完成登录。进去后同样先让它介绍当前目录，不创建或修改文件。

Codex 会话内可以输入 `/status` 查看当前配置，输入 `/permissions` 查看和调整权限。初次试用建议保留操作确认，不要直接开启完全访问。相关命令见 [Codex CLI 官方说明（英文）](https://learn.chatgpt.com/docs/codex/cli)。

![配图](./img-03.jpg)

## 四、让两个工具完成同一个任务

现在回到两个工具的会话，分别发送下面这段提示词：

> 在当前项目里完成一个小练习：
> 建立 sample 文件夹，在里面创建 3 个 .txt、2 个 .md、1 个 .json 空文件。
> 写一个 PowerShell 脚本，统计 sample 目录中各种扩展名的文件数量，按数量从多到少打印。
> 只统计这个目录的直接子文件，不递归，不统计隐藏文件，也不要把脚本自身算进去。
> 使用本机已有环境，不安装软件或依赖，不修改系统设置。
> 写完后自己运行一次。如果报错，说明原因，修复后再运行。
> 最后告诉我：创建或修改了哪些文件、实际运行了什么命令、输出是什么，并给出我可以复制执行的复跑命令。不要替我提交 Git。

这个任务把输入、统计范围和输出要求都写得比较清楚，任务范围也小，方便直接对照检查。两个工具写出来的脚本实现可能不一样，但统计结果应该一致。

遇到权限确认弹窗时，先看一眼它准备在哪个目录跑什么命令、会动哪些文件，确认没问题再放行（第一次跑建议只选允许本次操作）。两个工具弹窗的次数可能不同，这取决于各自的默认权限设置。

![配图](./img-04.jpg)

运行过程中，如果脚本先报错，再看它怎么读报错、改脚本并重新执行，可以留意一下这个闭环纠错的过程。

## 五、用三个问题验收

等它说完成后先别急着关会话，另开一个 PowerShell 窗口进入对应的练习目录检查。

**第一个问题：它改了哪些文件？**

执行：

```powershell
git status --short
```

这里会列出新增和修改的文件状态（通常会看到新建的脚本和 `sample` 目录）。再用编辑器打开脚本看一眼，确认它确实只做了要求的统计逻辑。

注意，新建但尚未跟踪的文件不会出现在普通 `git diff` 的输出里，别看到 diff 为空就以为它没有新增代码。

**第二个问题：它实际跑了什么命令？**

回到会话记录，核对它执行过的命令和工具返回的终端输出。

根据这次任务，预期统计结果是：

```text
.txt   3
.md    2
.json  1
```

输出里的表头、空格和列宽可以不同，扩展名、数量和排序应该一致。

**第三个问题：我自己再跑一遍，结果一样吗？**

在对应的练习目录里，复制它给出的复跑命令再执行一次。如果报错，把所在目录、执行的命令和完整报错贴回原会话，让它解释并修复后再验证。

![配图](./img-05.jpg)

验收通过后，在两个练习目录中分别提交：

```powershell
git add -A
git commit -m "agent: first run"
```

这样每个目录就都有任务前后的记录。以后在真实项目里也可以沿用这个习惯：动手前先提交好当前进度，跑完检查改动，确认没问题再提交。Git 能回滚仓库里的文件版本，但如果涉及装软件或改系统配置，还是要自己额外留神。

## 六、几个常见问题

下面是几个上手时最常碰到的环境问题，可以直接对照排查（也可以把完整报错贴给 AI 帮忙定位）：

### claude 或 codex 提示找不到命令

先关掉终端重开。如果仍然失败，检查安装器是否正常结束，以及安装目录是否已经写入 `PATH`。Claude Code 可以对照[官方安装排错页（英文）](https://code.claude.com/docs/en/troubleshoot-install)排查。

**'irm' is not recognized...**

通常是在 CMD 里运行了 PowerShell 命令。重新打开 PowerShell 再执行本文命令即可。

**The token '&&' is not a valid statement separator**

常见于把带 `&&` 的命令粘贴进了旧版 Windows PowerShell。本文的命令按行执行就行，不需要用 `&&` 连接。这两种终端混用问题也列在 [Claude Code 官方安装说明（英文）](https://code.claude.com/docs/en/setup)里。

### Git 提示 Author identity unknown

Git 提交需要姓名和邮箱。在当前练习目录中执行下面两行，把引号里的内容换成自己的信息：

```powershell
git config user.name "你的名字"
git config user.email "你的邮箱"
```

这里没加 `--global`，配置只作用于当前仓库；两个练习目录需要分别设置。设好后重跑刚才失败的提交命令即可。配置说明见 [Git 官方文档（英文）](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup)。

### 安装报 403、下载失败，或者登录失败

先确认报错卡在下载、安装还是登录哪一步，保留完整终端输出再去查对应文档，只看一个错误码往往很难定位。

### Agent 说运行成功，我自己却跑不起来

把你当前所在的目录、执行的完整命令和报错信息一起贴回去，让它检查工作目录、脚本路径或运行环境后重新验证。

## 七、跑通后的小验证

两个工具都跑通后，可以顺手验证一下脚本是不是真的在动态统计：往各自的 `sample` 目录里手动再建一个 `.txt` 文件，重跑一遍脚本，确认 `.txt` 的计数能跟着从 3 变成 4。

## 参考来源

- [Claude Code 高级安装文档](https://code.claude.com/docs/en/setup)
- [Codex CLI 文档](https://learn.chatgpt.com/docs/codex/cli)
- [ChatGPT 桌面 App（Windows）文档](https://learn.chatgpt.com/docs/windows/windows-app)
- [Codex 定价与用量文档](https://learn.chatgpt.com/docs/pricing)

---

*本文最初发布于 X「@ruofeng_x」。*
