<div align="center">

# a8-devtools

**简体中文** · [English](README.en.md)

**给 AI 编码用的 Windows 开发工作台**

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Local](https://img.shields.io/badge/Local--first-no%20cloud-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>让 AI 在一个"改不坏、丢不了、学得会"的环境里写代码</b><br/>
  项目地图、工程规则、隔离沙箱、提交审查、经验沉淀，打包成一条流水线。<br/>
  适合同时维护多个仓库、用 AI 写代码、又不想放弃工程控制的开发者。
</p>

[看界面](#-界面巡览) • [它解决什么](#-它解决什么) • [一条流水线](#-一条流水线) • [为什么是它](#-为什么是它) • [快速上手](#-快速上手) • [深入了解](#-想深入了解)

</div>

---

## 🎯 它解决什么

| 你的日常 | 它怎么帮 |
| :--- | :--- |
| 同时开好几个仓库，AI 每次都要重新问"这是哪个项目、依赖谁" | **项目地图**：一次登记仓库、角色和依赖，之后按需下钻，不用把整个宿主机塞进上下文 |
| 规则写在脑子里，换个会话就忘；这个 IDE 调好，那个 IDE 又重来 | **规则只写一次**：Antigravity 与 DeepSeek Harness 共用同一份技能和红线 |
| 想让 AI 大胆改，又怕改坏源仓库、占满 C 盘 | **秒级工作区**：每个改动独立一份，改坏直接删，源仓库不动，磁盘几乎不占 |
| 提交前没人把关，AI 改完就推 | **提交前机器先审**：机械检查加架构裁决，再交给人拍板 |
| 踩过的坑、做过的决策，下次还要重来 | **经验自动沉淀**：知识库、工作记录、每日提案、夜间整理 |

---

## 📸 界面巡览

> 真实运行界面，每个菜单一张。点击图片可查看原图。

[![仓库地图](assets/screenshots/repo-map.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/repo-map.webp?raw=true)

<sub>**仓库地图**：多仓库角色、Git 状态与文档计数一屏看清</sub>

[![规则规范](assets/screenshots/rules.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/rules.webp?raw=true)

<sub>**规则规范**：规则、检查与判定分开管，预算一眼可见</sub>

[![终审记录](assets/screenshots/reviews.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/reviews.webp?raw=true)

<sub>**终审记录**：AI 改动的事后复盘与通过率</sub>

[![上下文漂移](assets/screenshots/drift.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/drift.webp?raw=true)

<sub>**上下文漂移**：自动发现规则与文档冲突</sub>

[![可观测](assets/screenshots/observability.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/observability.webp?raw=true)

<sub>**可观测**：门禁趋势、置信度与提案采纳率</sub>

[![每日提案](assets/screenshots/proposals.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/proposals.webp?raw=true)

<sub>**每日提案**：每天一份 AI 改进建议，四态流转</sub>

[![知识大脑](assets/screenshots/brain.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/brain.webp?raw=true)

<sub>**知识大脑**：个人知识库、双向链接与素材收件箱</sub>

[![代码审核](assets/screenshots/code-review.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/code-review.webp?raw=true)

<sub>**代码审核**：提交前逐行审 Diff，批注直接回传 AI</sub>

[![虚拟镜像映射](assets/screenshots/workspaces.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/workspaces.webp?raw=true)

<sub>**虚拟镜像映射**：秒级工作区与实时磁盘节省</sub>

[![Hosts 维护](assets/screenshots/hosts.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/hosts.webp?raw=true)

<sub>**Hosts 维护**：本地域名一键切换</sub>

[![偏好设置](assets/screenshots/settings.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/settings.webp?raw=true)

<sub>**偏好设置**：任务栏网速条、开机自启与远控提醒</sub>

[![内核与驱动](assets/screenshots/doctor.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/doctor.webp?raw=true)

<sub>**内核与驱动**：WinFsp / BindFlt 一键体检与安装</sub>

[![模型参数](assets/screenshots/model.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/model.webp?raw=true)

<sub>**模型参数**：裁决模型、阈值与接口端点</sub>

---

## 🔁 一条流水线

```mermaid
flowchart LR
    A["① 开工<br/>地图 · 规则 · 知识库"] --> B["② 编码<br/>独立工作区"]
    B --> C["③ 收工<br/>机器审查 + 人工审核"]
    C --> D["④ 提交<br/>一键推送"]
    D --> E["⑤ 沉淀<br/>文档 · 知识 · 遥测"]
    E --> A
```

开工前，AI 先读项目地图、工程规则、知识库和每日提案；编码时在独立工作区里改；收工前机器先跑检查和裁决；提交后经验和文档自动留下，下一轮直接复用。

---

## ✨ 为什么是它

- **本地优先**：代码、规则、知识库都在本机，不经过任何云服务，也没有账号和订阅。
- **原生 Windows**：托盘、任务栏、截图、文件系统全部原生实现，不弹黑窗、不占后台。
- **两个 IDE 通用**：Antigravity 与 DeepSeek Harness 共用一份插件，不用维护两套规则。
- **敢让你试错**：写时复制工作区秒级创建，改坏了删掉即可，源仓库零污染。
- **开源可改**：MIT 协议，Rust + Tauri，规则和检查都放在明面上。

---

## 🚀 快速上手

```powershell
git clone https://github.com/007slm/a8-devtools.git
cd a8-devtools
.\start.bat
```

1. 首次运行会自动构建并启动工作台（需要 Rust 1.85+）。
2. 打开「设置 → 内核与驱动」，点一键安装 WinFsp。
3. 在「仓库地图」登记你的项目，开始用。

<details>
<summary>只用命令行？</summary>

```powershell
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

</details>

> 只支持 Windows 10 / 11 x64；首次使用需要安装 WinFsp（仓库里自带安装包）。

---

## 📚 想深入了解

- [项目术语表](docs/glossary.md)：先把概念对齐
- [验证地图](docs/verify.md)：改哪块要跑哪些真实测试
- [平台与存储](docs/evergreen/platform-and-storage.md)：写时复制工作区怎么工作
- [桌面与网速](docs/evergreen/desktop-tray-and-settings.md)：网速条、截图、红带
- [看板与工作流](docs/evergreen/dashboard-and-workflows.md)：代码审核、提案、知识库
- [Agent Mind 治理](docs/evergreen/agent-mind-governance.md)：规则、审查、夜间整理
- [架构地图](AGENTS.md)：仓库级开发入口

---

## 🤝 参与贡献与开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎 Issue 与 Pull Request。

- 动手前先读 [AGENTS.md](AGENTS.md) 的架构地图与红线；
- 改动后按 [docs/verify.md](docs/verify.md) 跑对应验证；
- 提交前用 `/a8-commit`，不要绕过敏感文件拦截与编译门禁。
