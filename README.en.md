<div align="center">

# a8-devtools

**English** · [简体中文](README.md)

**A Windows development workbench for AI coding**

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Local](https://img.shields.io/badge/Local--first-no%20cloud-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>Give AI a place where it can't break things, can't lose context, and doesn't relearn the same lessons</b><br/>
  Repo map, engineering rules, isolated sandboxes, pre-commit review and retention — one pipeline.<br/>
  Built for developers who juggle several repositories, code with AI, and still want engineering control.
</p>

[See it](#-screenshots) • [What It Solves](#-what-it-solves) • [The Pipeline](#-the-pipeline) • [Why This One](#-why-this-one) • [Quick Start](#-quick-start) • [Go Deeper](#-go-deeper)

</div>

---

## 🎯 What It Solves

| Your day | How it helps |
| :--- | :--- |
| You keep several repos open, and the AI asks again which project this is and what depends on what | **Repo map**: register repos, roles and dependencies once; drill down only when needed instead of stuffing the whole machine into context |
| Rules live in your head, vanish between sessions, and must be rebuilt in the next IDE | **Write rules once**: Antigravity and DeepSeek Harness share the same skills and red lines |
| You want the AI to move fast, but a broken change would pollute the source repo or fill the disk | **Workspaces in seconds**: every change gets its own copy; delete it if it goes wrong, the source is untouched, disk cost is near zero |
| Nobody reviews before the AI pushes | **The machine reviews first**: mechanical checks plus architecture verdicts, then a human decides |
| Pitfalls and decisions are relearned every time | **Experience is retained**: knowledge base, work records, daily proposals, nightly cleanup |

---

## 📸 Screenshots

> Real running UI, one image per menu. The UI language is Chinese. Click any image for the full-resolution original.

[![Repo Map](assets/screenshots/repo-map.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/repo-map.webp?raw=true)

<sub>**Repo Map**: roles, Git status and document counts across repositories</sub>

[![Rules](assets/screenshots/rules.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/rules.webp?raw=true)

<sub>**Rules**: rules, checks and verdicts kept separate, with a visible budget</sub>

[![Reviews](assets/screenshots/reviews.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/reviews.webp?raw=true)

<sub>**Reviews**: post-change review history and pass rate</sub>

[![Context Drift](assets/screenshots/drift.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/drift.webp?raw=true)

<sub>**Context Drift**: catches rule and documentation conflicts automatically</sub>

[![Observability](assets/screenshots/observability.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/observability.webp?raw=true)

<sub>**Observability**: gate trends, confidence and proposal adoption</sub>

[![Daily Proposals](assets/screenshots/proposals.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/proposals.webp?raw=true)

<sub>**Daily Proposals**: one AI improvement digest per day, with a four-state workflow</sub>

[![Knowledge Base](assets/screenshots/brain.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/brain.webp?raw=true)

<sub>**Knowledge Base**: personal wiki, backlinks and a raw-note inbox</sub>

[![Code Review](assets/screenshots/code-review.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/code-review.webp?raw=true)

<sub>**Code Review**: line-by-line diff before commit, annotations sent back to the AI</sub>

[![Virtual Workspaces](assets/screenshots/workspaces.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/workspaces.webp?raw=true)

<sub>**Virtual Workspaces**: workspaces in seconds with live disk savings</sub>

[![Hosts](assets/screenshots/hosts.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/hosts.webp?raw=true)

<sub>**Hosts**: switch local domains in one place</sub>

[![Preferences](assets/screenshots/settings.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/settings.webp?raw=true)

<sub>**Preferences**: taskbar speed bar, autostart and remote-share alerts</sub>

[![Kernel & Drivers](assets/screenshots/doctor.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/doctor.webp?raw=true)

<sub>**Kernel & Drivers**: one-click WinFsp / BindFlt check and install</sub>

[![Model Parameters](assets/screenshots/model.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/model.webp?raw=true)

<sub>**Model Parameters**: verdict model, threshold and endpoint</sub>

---

## 🔁 The Pipeline

```mermaid
flowchart LR
    A["① Start<br/>map · rules · knowledge"] --> B["② Code<br/>isolated workspace"]
    B --> C["③ Finish<br/>machine review + human review"]
    C --> D["④ Commit<br/>one-click push"]
    D --> E["⑤ Retain<br/>docs · knowledge · telemetry"]
    E --> A
```

Before coding, the AI reads the repo map, engineering rules, knowledge base and daily proposals. While coding, it works inside an isolated workspace. Before commit, the machine runs checks and verdicts. After commit, experience and docs are retained for the next round.

---

## ✨ Why This One

- **Local-first**: code, rules and knowledge stay on your machine; no cloud service, no account, no subscription.
- **Native Windows**: tray, taskbar, screenshots and filesystem are all native; no console flashes, no background bloat.
- **Both IDEs**: Antigravity and DeepSeek Harness share one plugin, so you never maintain two rule sets.
- **Safe to experiment**: copy-on-write workspaces are created in seconds; delete a broken one and the source stays untouched.
- **Open and editable**: MIT license, Rust + Tauri, rules and checks are visible.

---

## 🚀 Quick Start

```powershell
git clone https://github.com/007slm/a8-devtools.git
cd a8-devtools
.\start.bat
```

1. The first run builds and launches the workbench (Rust 1.85+ required).
2. Open **Settings → Kernel & Drivers** and run the one-click WinFsp installer.
3. Register your repositories in **Repo Map** and start.

<details>
<summary>Prefer the CLI?</summary>

```powershell
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

</details>

> Windows 10 / 11 x64 only. WinFsp is required on first use; the installer ships with the repo.

---

## 📚 Go Deeper

- [Glossary](docs/glossary.md): align on terms first
- [Verification map](docs/verify.md): which real tests each change must run
- [Platform & Storage](docs/evergreen/platform-and-storage.md): how copy-on-write workspaces work
- [Desktop & Speed](docs/evergreen/desktop-tray-and-settings.md): speed bar, capture, alert band
- [Dashboard & Workflows](docs/evergreen/dashboard-and-workflows.md): code review, proposals, knowledge base
- [Agent Mind Governance](docs/evergreen/agent-mind-governance.md): rules, review, nightly cleanup
- [Architecture map](AGENTS.md): the repo-level entry point

---

## 🤝 Contributing & License

Released under the [MIT License](LICENSE). Issues and pull requests are welcome.

- Read [AGENTS.md](AGENTS.md) for the architecture map and red lines before changing code.
- Follow [docs/verify.md](docs/verify.md) to run the right verification after a change.
- Use `/a8-commit` before pushing; do not bypass sensitive-file blocking or compile gates.
