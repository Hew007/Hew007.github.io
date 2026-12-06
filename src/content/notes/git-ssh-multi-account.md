---
title: "Git SSH 多账号配置备忘"
description: "同时管理个人 GitHub 与公司 GitLab 仓库时的 ~/.ssh/config 速查。"
pubDate: 2026-10-12
stage: "seed"
tags: ["Git", "SSH"]
---

当同一台电脑需要区分个人 GitHub 与工作 Git 账号时，可以通过 `~/.ssh/config` 为不同主机别名指定独立私钥：

```text
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_personal
```

然后在对应仓库下单独配置 `git config user.name` 与 `git config user.email`（或使用 `~/.gitconfig` 的 `includeIf` 按目录自动切换）。
