<div align="center">

# a8-devtools

**English** · [简体中文](README.md)

**AI-native development harness: a Windows engineering workbench for AI coding**

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20Node.js-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Harness](https://img.shields.io/badge/Harness-DeepSeek%20Harness%20%2B%20Antigravity-6f42c1.svg?style=flat-square)](https://github.com/007slm/a8-devtools) [![Local-first](https://img.shields.io/badge/Local--first-local%20assets%20%2B%20external%20AI%20services-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MITNC--1.0-red.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>Give AI a place where it can't break things, can't lose context, and doesn't relearn the same lessons</b><br/>
  Repo map, engineering rules, isolated sandboxes, pre-commit review and retention — one pipeline.<br/>
  <b>DeepSeek Harness (DSH)</b> and <b>Antigravity</b> are two co-equal, first-class hosts: they share one source of truth in <code>skills/</code> and <code>rules/</code>, each through its own host adapter. The Windows desktop workbench, CowFS and governance dashboards form the native base.<br/>
  Built for developers who juggle several repositories, code with AI, and still want engineering control.
</p>

[See it](#-screenshots) • [What It Solves](#-what-it-solves) • [The Pipeline](#-the-pipeline) • [Why This One](#-why-this-one) • [DeepSeek Harness Integration](#deepseek-harness-integration) • [Antigravity Support](#antigravity-support) • [Quick Start](#-quick-start) • [Go Deeper](#-go-deeper)

**Independent project notice**: a8-devtools is not an official product of DeepSeek or Antigravity and has no official endorsement. The names and rights of DeepSeek Harness, DeepSeek and Antigravity belong to their respective owners.

</div>

## Contents

- [What It Solves](#-what-it-solves)
- [Screenshots](#-screenshots)
- [The Pipeline](#-the-pipeline)
- [Why This One](#-why-this-one)
- [Shared Core and Host Comparison](#shared-core-and-host-comparison)
- [DeepSeek Harness Integration](#deepseek-harness-integration)
- [Antigravity Support](#antigravity-support)
- [Quick Start](#-quick-start)
- [Go Deeper](#-go-deeper)
- [Contributing & License](#-contributing--license)

---

## 🎯 What It Solves

| Your day | How it helps |
| :--- | :--- |
| You keep several repos open, and every time the AI asks again which project this is and what depends on what | **Repo map**: register repos, roles and dependencies once, then drill down on demand instead of stuffing the whole machine into context |
| Rules live in your head, vanish between sessions, and must be rebuilt in the next IDE | **Write rules once**: Antigravity and DeepSeek Harness share the same skills and red lines |
| You want the AI to move fast, yet fear it will pollute the source repo or fill up the C: drive | **Workspaces in seconds**: every change gets its own workspace; delete it if it goes wrong, the source stays untouched, and disk use comes only from the diff layer |
| Nobody checks before the AI pushes | **The machine reviews first**: mechanical checks plus architecture verdicts, then a human decides |
| Pitfalls and decisions are relearned every time | **Experience is retained**: knowledge base, work records, daily proposals, nightly curation |

---

## 📸 Screenshots

> Real running UI, one image per menu. The UI language is Chinese. Click any image to view the full-resolution original. Values shown in the screenshots are for interface illustration only and are not measured performance or benefit data.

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

Before coding, the AI reads the repo map, engineering rules, knowledge base and daily proposals. While coding, it works inside an isolated workspace. Before wrapping up, the machine runs checks and verdicts first. After commit, experience and docs stay behind for the next round.

This is the full shape of the product. Each host joins the pipeline through its own native mechanisms: on the Antigravity side, the native plugin, turn-level Stop Hook, dedicated subagents and nightly schedule carry it; on the DSH side, the in-repo bundle's shared skills, always-on rules, explicit commit gate and DSH-only swarm mode carry it. Which parts are automatic and which need an explicit trigger is spelled out in the two sections below.

---

## ✨ Why This One

- **Local-first**: The desktop workbench, COW workspaces, rules, knowledge base and dashboards are local assets kept on your machine, and the workbench itself requires no account registration for this project and no subscription. Model inference and on-demand external services are not covered by that promise: the model service you choose, the DSH host, the optional Decisions API, Grok daily proposals and OpenCode/Herdr each reach external services under their own configuration and usually need network access, accounts, keys or a matching environment.
- **Native Windows**: Tray, taskbar network-speed bar, frozen multi-monitor screenshots, Explorer overlay and the copy-on-write filesystem are all implemented natively; background probes and external commands go through native Win32 APIs or `CREATE_NO_WINDOW`, so no console windows flash. After launch the desktop app stays in the tray and, per your settings, samples network speed and shows a remote-control warning. These are local background capabilities, not "zero background footprint".
- **One harness, two first-class hosts**: Antigravity and DeepSeek Harness are not "two IDEs sharing one plugin". They are two fronts of the same harness that share the `skills/` and `rules/` source of truth, each with its own host adapter layer. The Antigravity side keeps native hooks, dedicated subagents and the dashboard loop; the DSH side has its own bundle and a DSH-only "Swarm mode" for parallel orchestration.
- **Safe to experiment**: Copy-on-write workspaces are created in seconds; delete a broken one and the source repository is never rewritten. Actual disk usage depends on the size of the diff layer; a `bindflt` passthrough mapping is a separate path and not the same as copy-on-write isolation.
- **Source-available and editable**: [MITNC-1.0 (MIT + NO CLAUDE License)](LICENSE). The desktop layer is Rust + Tauri 2; the governance plugin and DSH adapter are Node.js / Python scripts, and rules and checks are out in the open.

---

## Shared Core and Host Comparison

Antigravity support and DeepSeek Harness integration are not a "main line and a backup". They are two fronts of the same AI-native harness: the same `plugins/a8-agent-mind/skills/` (12 skills) and `rules/` (`mind-rules.md` and `TOKENS.md`) source of truth, plus the same set of scripts, templates and decision specs; each side has a host adapter layer that wires that source into its own native mechanisms. Change a skill or rule once and both sides benefit; there are no two copies to maintain.

| Dimension | DeepSeek Harness integration | Antigravity support |
| :--- | :--- | :--- |
| Adapter layer | In-repo bundle `plugins/a8-agent-mind/dsh/` (`private`, unpublished, must be installed from the full repository) | In-repo native plugin `plugins/a8-agent-mind/` (`plugin.json`, `hooks.json`, `agents/`, `sidecars/`) |
| Source wiring | `a8-skill-root` mounts the skills root; `a8-mind` reads `rules/` directly and injects the always-on prompt section | Antigravity natively reads the same `skills/` and the `trigger: always_on` rules |
| Native host mechanisms | Team task board, `subagent` / `subagent_fork`, Goal and Goal Round | Turn-level Stop Hook, dedicated subagents, MCP, Sidecar dashboard, `schedule` templates |
| What the plugin adds | `a8-swarm` standalone preset: automatic Team toggling, watchdog, scheduler patrol | Deterministic `stop_lint.py`, `judge_router` / Decisions API semantic gate, nightly `docs-sync` |
| Not provided | No turn-level Stop Hook; `agents/*.md` and the dashboard panel are not ported | Does not enable `a8-swarm` swarm mode (DSH only) |

Both sit on the same native base: the Windows desktop workbench, CowFS, code review, governance dashboards, knowledge brain and daily proposals can be used on their own, and they also host the "return to Antigravity to organize / push forward" loop. DSH users can use the bundle alone, without building the workbench or installing WinFsp.

---

## DeepSeek Harness Integration

DeepSeek Harness (DSH) is a first-class host. Its adapter is the in-repo bundle `plugins/a8-agent-mind/dsh/` (package `@a8/dsh-agent-mind`, version `0.3.0`, `private: true`): it mounts the 12 skills shared with Antigravity into DSH, reads the shared rules directly as an always-on system prompt section, and provides a DSH-only "Swarm mode" Lead preset plus a "蜂群执行者" worker preset. `cordis.patch.yml` declares six wiring rows: `a8-skill-root`, `a8-mind`, `a8-swarm-runtime`, `a8-swarm-worktree` (the optional worktree row, disabled by default), `preset-a8-swarm-worker` and `preset-a8-swarm`. DSH integration and the desktop workbench do not depend on each other; installing only the bundle does not require building the workbench or installing WinFsp.

### Installing the Bundle from the Full Repository

The bundle is not published to npm or a plugin marketplace, and you cannot copy `dsh/` out and distribute it on its own: at runtime it walks upward from the package directory to find the repository's `skills/` and `rules/`.

1. **Clone the full repository** locally (skip if you already have a local clone):
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   ```
2. **Install it in DSH** (either route): open DSH's **Plugins** page → **Add plugin** → select `plugins/a8-agent-mind/dsh/` inside the repository; or have DSH call `plugin_manager`'s `install_bundle` with the target set to that same directory.
3. **Confirm the result**: success returns `application: applied`. Any other status is not success.
4. **Restart DSH and open a new session**: existing sessions are pinned to the plugin and preset versions loaded at startup and do not hot-swap. Restarting is the safe route; a new session is the hard requirement.
5. **Enter Swarm mode**: a new session starts in Swarm mode ("蜂群模式" in the DSH UI) by default only when the profile sets `agent-preset-registry.selectedDefault: a8-swarm`. On other installations or profiles, select it manually in the new session. Standard is always kept, and you can switch back at any time.

No single command can prove the install works. Check these items in a **real new session**: only 3 `a8-*` skills are visible to the model; typing a gesture such as `/a8-prompt` enters the matching skill body; asking the model to restate the first interaction rule returns the rule from `rules/mind-rules.md`; and after switching to Swarm mode you should see tools such as `team_task_*`, `subagent` (workers default to the independent `a8-swarm-worker` executor preset), `interrupt_agent` and `create_goal` / `get_goal` / `update_goal`, with no `subagent_fork`. Standard does not inject the swarm prompt section, and the old `swarm_run` should not appear again. If you see `a8-agent-mind: skills directory not found` or `rules/mind-rules.md not found`, first check that you installed from the complete repository and opened a new session. These are acceptance checks, not an end-to-end test result already confirmed.

### Shared Skills and Always-On Rules

- **Skill catalog**: `a8-skill-root` mounts the 12 skills from the shared `skills/` into DSH (`includeDefaultRoots: false`, so it contributes only the plugin's own skill directory), with skill bodies loaded on demand. Three are visible to the model day to day: `a8-workflow` (development mainline and router to five scenario guides), `a8-ui-design` (automatic UI craft, no manual slash command) and `a8-brain` (knowledge brain; although visible, discipline reserves it for explicit user invocation).
- **Manual skills**: the other 9 (`a8-prompt`, `a8-statechart`, `a8-trace`, `a8-commit`, `a8-judge`, `a8-improve`, `a8-ui-verify`, `a8-dsh-review`, `a8-herdr`) stay out of the everyday model-callable list; their bodies are injected only when the user enters the matching `/a8-*` gesture. Within the DSH host, `a8-herdr` is strictly forbidden to invoke itself.
- **Always-on rules**: `a8-mind` reads the same `rules/mind-rules.md` and `rules/TOKENS.md` used by Antigravity (frontmatter stripped, then concatenated) and registers them as the system prompt section `a8-mind-rules` (`order: 150`, byte cap `24,000`; past the cap it truncates by line and appends a pointer to the full text). The two rule files currently total about 18 KB. They ride along in the relevant model requests and consume real context budget; bytes are not tokens.
- **Single source of truth**: DSH keeps no second rule copy. Skills, scripts, templates, decision specs and the Wiki exist once and are read by each host's adapter layer.

### Swarm Mode: an Event-Driven Coordinator That Dispatches on Demand

"Swarm mode" is a standalone agent preset that takes effect only in DSH (`a8-swarm`, displayed as "蜂群模式"). It is not a `/swarm` command, and it is not the `swarm_run` tool. It does not replace Standard, and it is not an all-hands Deep Research mode by default. The main agent is the Lead, a long-lived, non-blocking, event-driven coordinator (Coordinator) responsible for breakdown, dispatch, review, integration, final acceptance and commit. Dispatching on demand is the default way of working:

- **Ordinary Q&A, code explanation, design or architecture discussion, single-file lookup, read-only investigation**: dispatch 1 read-only worker to do the minimum necessary reading and return a quick conclusion; the Lead reviews and answers. No Team task board, no Goal, and no separate verification, documentation or risk-review roles. Do not expand this into multi-angle Deep Research.
- **Small, low-risk, single-point fixes** (1–2 files, clear behavior and acceptance criteria, no isolated environment needed to reproduce): dispatch 1 worker to implement and self-test; the Lead reviews. When independent reproduction is needed or risk is higher, add at most 1 independent verifier (1–2 workers in total). No Goal; the Lead does not edit directly.
- **Multi-file or multi-module work, substantive changes to behavior, contracts, permissions or security, or several independent deliverables**: only then take the team route, starting 2–4 workers across independent workflows. For medium or high risk, or when independent reproduction is needed, create implementation tasks and independent verification tasks as pairs (the verifier is not the implementer and writes only tests, reports or an isolated environment). Documentation sync and read-only risk review are added as needed, not staffed by default.
- **The Lead always stays in the Coordinator role and never implements**: research, analysis, implementation, documentation and verification are all dispatched to workers; the Lead does not claim implementation or research tasks. Only when every worker is blocked or has failed does the Lead take over implementation and record the reason. On medium- and high-risk team tasks, first-round verification is performed by independent verifiers (who are not the implementers); documentation sync and read-only risk review take part only as needed and do not take over first-round verification. The Lead retains final evidence review, final acceptance and commit; for low-risk small fixes, the worker's self-test is reviewed by the Lead during final acceptance.
- **The Lead runs on an event loop and can add or redirect work mid-flight**: `subagent` returns immediately, and workers default to the independent `a8-swarm-worker` executor preset (lean worker persona and toolset, without nesting delegation, Goal, workflow, ask-user or interrupt tools; `subagent_fork` is not mounted in this mode). A worker completion notice wakes an idle Lead. Each wake handles one event (new user message, worker completion notice or scheduler patrol): read the current state, take the smallest action, then end the turn. Do not call `wait_agent` to idle-wait or poll. For a new independent request with non-overlapping write scope, start a new worker; if it depends on a running worker, create a pending Team task with `blocked_by` and dispatch only after the predecessor completes. To redirect a running worker, choose by cost: `send_message` steers at the next step; `interrupt_agent` stops the current turn and a following `send_message` wakes it with the new direction; when the old direction is wholly invalid, `interrupt_agent` then abandon the old worker and start a clean worker with `subagent`. DSH currently has no model-facing dispose tool for a local worker, so the stopped worker still occupies concurrency capacity; `subagent` also takes no directory argument and Desktop does not mount worktree tools by default, so workers share the workspace and overlapping write scopes still serialize through `blocked_by`.
- **Backfill only when parallel work genuinely pays off**: when a worker finishes, fails, is interrupted or goes idle, the Lead first reviews the board for acceptance, then reassigns or starts the next batch, preferring to reuse inactive specialists through `send_message`. When the remaining work naturally narrows to a single implementer or genuinely serial steps, stop the parallelism instead of padding to 4–6. Serialize only for real write conflicts, exclusive writes to a shared environment or an explicit `blocked_by`. The watchdog and scheduler patrol are oversight resources and do not count toward delivery parallelism. When the Lead receives an 【A8 蜂群调度巡检】 reminder or finishes a worker batch, the Lead must make a parallelism decision: if there are still independent workflows that can run in parallel (field diagnosis, data repair, independent verification, documentation and so on), dispatch them immediately or backfill; if the work truly cannot be split, state the concrete task IDs, `blocked_by`, exclusive write resource or real serial dependency, and do not split just to fill headcount. Lightweight Q&A or small fixes that truly cannot be split only need that concrete reason; no Team board or Goal is forced.
- **Goals only for long, multi-round tasks**: only for long-running, multi-phase work expected to span multiple automatic Goal Rounds does the Lead explicitly create a Goal with `create_goal` (the runtime does not create one automatically). Ordinary Q&A, small single-point fixes and tasks that can be accepted in one parallel pass get no Goal; using Team is not a reason to create one. At the start of each automatic Goal Round, the Lead uses `get_goal` and `team_task_list` to compare the `objective`, acceptance criteria and real evidence, and calls `update_goal complete` only when they are met. A goal is marked blocked only when the same blocker has persisted for the number of consecutive rounds required by the tool (default 3) and a concrete reason is written down. Whether to create a Goal and whether it is met are semantic judgments by the Lead, not an independent evaluator or a hard runtime guarantee.

### Native Capabilities vs. Plugin Runtime

| Capability | Owner | What it does and where the boundary is |
| :--- | :--- | :--- |
| Team task board | DSH native | `team_task_create` / `team_task_get` / `team_task_update` / `team_task_list` provide shared tasks, dependencies, write scopes and status. This is the handoff surface between Lead and workers; the plugin does not invent a second DAG. |
| Subagents and member collaboration | DSH native + `a8-swarm-worker` | `subagent` returns immediately after starting a worker; workers default to the independent `a8-swarm-worker` executor preset (lean persona and toolset without nesting delegation, Goal, workflow, ask-user or interrupt tools; `maxDepth: 1`), and `subagent_fork` is not mounted in this mode. Completion notices wake an idle Lead; `send_message` steers a running worker at its next step, `interrupt_agent` stops its current turn, and `list_agents` inspects members. DSH currently has no model-facing local-worker dispose tool, and `subagent` takes no directory argument. |
| Goal mode | DSH native | `create_goal` / `get_goal` / `update_goal` and Goal Round continuation are provided by DSH. Whether to create a Goal is the Lead's decision; the runtime neither creates Goals nor drives continuation. |
| Standalone preset | DSH native `agent-preset` + plugin persona | Registers `a8-swarm`: Lead persona + Standard toolset. It contains no `workflow-ptc` / `tool-workflow`, so there is no second concurrency orchestration path that bypasses the Team task board. |
| Automatic Team toggle | `a8-swarm-runtime` plugin runtime | Recognizes an `a8-swarm` root session and turns Team on automatically; when you switch away from the preset, it turns Team off and clears its state. It does not change Team state already present in other Standard sessions. First-turn tool assembly still has to be confirmed in a real new session. |
| Watchdog `SwarmWatchdog` | `a8-swarm-runtime` plugin runtime | A deterministic timer, not an LLM: every 15 seconds it inspects subagents under the root. After 10 consecutive minutes with no host-observable activity, or 30 minutes of total runtime, it invokes the native interrupt. Failed synchronous interrupts are retried with backoff, up to 3 times, after which the state is recorded as `interrupt_failed`. After a successful interrupt, DSH itself sends the native `Background subagent ... was stopped before it finished` completion notice, which wakes an idle Lead; the watchdog does not duplicate it (verified by real DSH E2E). Only after 3 failed interrupt attempts (`interrupt_failed`) does the watchdog send a non-human `source.kind='a8-swarm-watchdog'` failed-interrupt reminder via `root.inject` (running root) or `root.followup` (idle root); notification failure only logs a warning and does not turn the interrupt failure into a success. It does not reassign, judge quality or edit the task board, and it may interrupt a worker that has emitted no host events for a long time while still working normally outside. Follow-up is up to the Lead. |
| Scheduler patrol `SwarmScheduler` | `a8-swarm-runtime` plugin runtime | Runs alongside the stall watchdog in the same runtime, sharing `tickMs` (default 15 seconds) and the same live-subagent observation instead of adding a second polling loop. It counts actually running workers (`status === 'running'` and `rootOf(child) === root` from `ctx.agents.list()`) and takes `capacityOf(root).limit` as the capacity limit, so idle resident or interrupted slots are not counted as running. It applies to every live `a8-swarm` root that is still making progress: root `running`, or root idle between events with actually running workers; an idle root with no running workers is cleared. It does not depend on a Goal existing or being active/armed, and it does not extend to Standard sessions. The parallelism target is `min(minActiveWorkers, capacity.limit)` (`minActiveWorkers` defaults to 4). When running workers stay below the target for `underuseMs` (default 120000 ms, or 2 minutes), it sends a non-human reminder only to the Lead: `root.inject` writes it into the next step when the root is `running`, while `root.followup` starts a new turn and wakes an idle root. The reminder carries the running count and capacity, how long the session has been below target, task-board counts (in_progress, ready pending, completed), "reminder N for this under-saturation episode", and an event-loop reminder to end the turn after dispatch instead of idling in `wait_agent` or polling. After that it may repeat every `nudgeCooldownMs` (default 180000 ms, or 3 minutes); there is no separate 10-minute cooldown. Wording escalates by count: the 1st reminder asks the Lead to judge whether the work truly cannot be split, list any independent workflows that can still run in parallel (field diagnosis, data repair, independent verification, documentation and so on), and either dispatch or backfill immediately; if it truly cannot be split, the Lead must state the concrete `blocked_by`, exclusive write resource or real serial dependency instead of padding headcount. The 2nd points out that "parallelism has not recovered" and forbids piling the above work onto a single worker or having the Lead take over a worker's implementation work. From the 3rd onward it reports "sustained under-saturation" and requires the Lead's next reply to give a parallelism decision before continuing other work. When a tick observes that the target is met, the root is idle with no running workers, the root is cleaned up or the session leaves the preset, it clears the low-parallelism start time, cooldown and reminder count, so a later episode must again wait a full `underuseMs` and restarts at reminder 1. The reminder is injected first and state is written only after it succeeds; if `root.inject` throws, the failure is logged, no reminder count is consumed and no cooldown is entered, and the next tick retries. It only reminds: it does not automatically create tasks, start or stop workers or change Team. Lightweight sessions may also receive reminders while running below target; if the work truly cannot be split, the Lead only needs to state the concrete reason and is not forced to pad the team. How DSH renders or wakes the Lead for this injected reminder in a real multi-session run, and how the Lead actually responds, remain unverified. |

**Optional worktree isolation (off by default)**: set the environment variables before launching DSH, restart DSH and open a new session; then `A8_SWARM_WORKTREE=1` enables the `a8-swarm-worktree` host row and the Lead's `enter_worktree`/`exit_worktree` tools (`A8_SWARM_GIT` selects Git, default `git`; `A8_SWARM_NODE` selects node, default `node`). Windows example: `$env:A8_SWARM_WORKTREE="1"`, `$env:A8_SWARM_GIT="$env:LOCALAPPDATA\GitHubDesktop\app-3.5.4\resources\app\git\cmd\git.exe"`, `$env:A8_SWARM_NODE=(Get-Command node).Source` (replace the GitHub Desktop version with the installed directory). The Lead runs `enter_worktree(name)` -> `subagent` (the child inherits the current directory) -> `exit_worktree` to give a worker its own worktree, then dispatches a worker for integration and verification. This requires modern Git: local system Git 2.20.1 is incompatible (verified with GitHub Desktop's bundled Git 2.47.3 under `danger-full-access`; `workspace-write` may hit Windows ACL limits). When off, the tools are not visible; the DSH worktree runtime does not merge or clean up branches automatically.

In addition, only confirmed P1 or blocking defects are immediately split into an independent fix task and an independent verification task; unconfirmed candidates first get a minimal verification task. The watchdog and scheduler patrol are reminder and interruption mechanisms, not automatic fixers or quality inspectors. Division of work, backfilling and Goal judgment still rest on the Lead's prompt discipline, not hard runtime enforcement.

### It Can Reduce Waiting, but It Is Not Guaranteed to Be Faster

This repository contains **no benchmark of DSH swarm mode against a single agent** — not for elapsed time, throughput, tokens, cost or success rate. So this section discusses mechanisms only and makes no percentage or multiplier promises.

- **Where there is a chance to benefit**: the task splits into several independent workflows with mutually exclusive write scopes; the board keeps a steady supply of ready work and the Lead reviews and backfills promptly; long multi-round tasks hold their objective through Goal and the shared board; a worker with no host activity for a long time is interrupted by the watchdog, freeing a concurrency slot; rules are shared and skill bodies load on demand.
- **Where it can be slower and more expensive**: every worker adds model calls, tokens and cost. On tightly serial, small or unclear tasks, the fixed cost of teaming, building a board, reviewing and integrating can exceed the benefit; integration and acceptance themselves become the bottleneck; always-on rules still occupy context. Real wall-clock time also depends on model responsiveness, external API rate limits, host capacity and tool latency. Whether to parallelize depends on the task, the models, capacity and the bill, not on flipping a switch.

### DSH Boundaries and Unported Capabilities

| Concern | Real boundary |
| :--- | :--- |
| Publishing and installation | Not published to npm or a plugin marketplace; you must install from the full repository and cannot copy `dsh/` alone. The bundle is a Node.js / JS adapter layer and has so far been verified only in a Windows environment. |
| Turn-level Stop Hook | Antigravity's Stop Hook is not attached, and `hooks.json` has no effect in DSH. Mechanical lint belongs to step 2 of `/a8-commit` and to repository gates; it does not intercept every turn automatically. |
| Commit and semantic review | `/a8-commit` and `/a8-judge` are explicitly triggered by the user. They need Git, Node, Python 3 (for example `py -3`), the target repository's build, unit-test and lint gates, and Decisions API credentials when needed (`config.json` or `GEMINI_API_KEY`). In the default `/a8-commit`, the semantic stage first routes with `judge_router.py` and triages through the Decisions API with `decisions_client.py`; only alerts or high-risk surfaces go to `arch-judge` for final review against docs and call chains. `arch-judge` has no native port and must be adapted through a generic `subagent` carrying the role and red lines. The full six-step flow still awaits end-to-end acceptance on the DSH side. |
| Unported subagents | `agents/arch-judge.md`, `docs-sync.md` and `dsh-reviewer.md` still use Antigravity's frontmatter contract and have not been ported as native DSH subagents. |
| Dashboards, knowledge brain panel and cards | The `sidecars/panel` dashboard, Brain's Antigravity panel and "return to Antigravity to organize / push forward" are not ported. `<agent-embed>` works only in Antigravity; DSH uses plain Markdown or `present`. DSH can read and write Wiki files with ordinary file tools (default `wiki/` under the plugin root), but there is no panel, no one-click invocation and no automatic ingestion loop, and full ingestion and health checks have not been verified end to end. |
| Nightly curation and automatic retention | The DSH bundle does not wire up the nightly 20:00 `scan_docs_sync.mjs` / `docs-sync` automatic curation. When needed, the scripts can still be run manually in the repository; commits, retrospectives and documentation closeout are triggered explicitly by the user. |
| External review and execution engines | `a8-dsh-review` depends on Antigravity's `dsh-reviewer`, Herdr GUI (`herdr-app`) and OpenCode, and is not an out-of-the-box DSH capability; `a8-herdr` is strictly forbidden to self-invoke inside the DSH host; `a8-ui-verify` provides only the process and ships no browser or Playwright, and the `browser` subagent is not declared in the preset, so it needs existing scripts and a browser environment in the target repository or supplied by the host. |
| Other usage boundaries | `a8-statechart` scripts have zero third-party dependencies, but their example paths are specific to the maintainer's machine; script examples in `a8-commit` also need real paths substituted; Mermaid rendering in DSH chat is unverified; real writes to disk and the scope of past-session retrieval in `a8-improve` have not been verified end to end. |
| Where verification stands today | `swarm-preset.test.mjs` 1/1, `swarm-runtime.test.mjs` 23/23 and `repo-map-injection.test.mjs` 13/13 pass (37/37 total; `swarm-preset.test.mjs` guards the Lead/Worker presets, absence of `subagent_fork`, and the worktree environment gate; `swarm-runtime.test.mjs` has 10 scheduler cases and the rest cover automatic Team toggling, watchdog interruption/notification and backoff). The runtime tests are wiring-level unit tests with a fake context and fake clock. The scheduler cases cover reminders with no Goal at all (including 0/1/3 running workers), any Goal state neither blocking nor resetting reminders and the patrol never reading Goals, target scaling, default/custom thresholds, the 120000 ms first-reminder threshold and 180000 ms repeat cadence, tiered wording with the event-loop reminder, continuing to patrol an idle root that still has running workers, not counting idle resident/interrupted slots as running (four occupied slots with only one running worker still triggers a reminder), clearing when an idle root has no running workers, fresh restart from episode reminder 1, no stale reminders, `forget`, `inject`/`followup` failure without consuming a count, successful watchdog interruption not duplicating the native stopped notice, and a terminal `interrupt_failed` reminder after three failed attempts. Separately, isolated E2E runs using the installed DSH `0.3.0-rc.5` headless composition and a local mock LLM exercised the real Agent loop across ten scenarios: first-turn tools and personas (31 Lead tools / 21 worker tools in the isolated composition; workers use the independent `a8-swarm-worker` executor preset); non-blocking dispatch and completion wake-up; idle-root scheduler `followup` adding a second worker; watchdog interruption waking via DSH's native stopped notice without duplication; mid-flight user addition; `send_message` steering consumed in the worker's next request; `interrupt_agent` followed by `send_message` resuming the worker; real Team board `team_task_create` -> worker `claim` -> `complete`; Goal Round auto-continuation; mode C (interrupt old worker, spawn a clean worker whose request contains no old prompt); and opt-in worktree isolation (`A8_SWARM_WORKTREE=1` + GitHub Desktop's bundled Git 2.47.3 + `danger-full-access`: `enter_worktree` created `e2e-wt`, the worker request cwd included `worktrees/e2e-wt`, `exit_worktree` returned to the main checkout, and the worker completion woke the Lead; with the flag off, `enter_worktree`/`exit_worktree` were not visible). Live Desktop GUI sessions, real-model quality/cost and automatic worktree merge/cleanup remain unverified; this is not a performance benchmark. Real first-turn tool assembly, slash-command body injection for the 9 manual skills, and whether a real model follows on-demand dispatch and Goal judgment still have to be confirmed item by item in a real new session. |

---

## Antigravity Support

Antigravity is likewise a first-class host. `plugins/a8-agent-mind/` is itself a native Antigravity plugin: `plugin.json` declares metadata and suggested prompts, `hooks.json` attaches the turn-level Stop Hook, `agents/*.md` are three dedicated subagents, `mcp_config.json` preloads the drift sensor, and `sidecars/panel/` provides the dashboard side panel. `skills/`, `rules/`, `scripts/` and `templates/` share the same source of truth as DSH. DSH's `dsh/` adapter layer does not modify these manifests, and the Antigravity side does not enable the swarm preset either. The two are not primary and backup, nor substitutes for each other.

### Installation and Native Entry Points

- **Where it goes**: install or mount the entire `plugins/a8-agent-mind/` directory into Antigravity's user plugin directory — on Windows `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind`, on Linux/macOS `~/.gemini/config/plugins/a8-agent-mind`. The maintainer's machine maps the repository directory there through a `bindflt` passthrough mapping, so repository edits appear immediately. Elsewhere, keep the whole plugin directory in place, then reload it the way Antigravity loads plugins and open a new session. Do not copy only `skills/`: hooks, agents, sidecars and scripts are all located by paths relative to the plugin root.
- **Plugin manifest**: `plugin.json` is currently version `1.6.0`, displayed as `A8 Agent Mind Dashboard`, with 7 `suggestedPrompts` (brainstorming, Herdr execution, commit, decision ledger, deep final review, retrospective, UI verification). `config.json` stores the Decisions API verdict model `gemini-decision-1`, the endpoint, timeout and confidence threshold `0.85`; the key is read through the environment placeholder `${GEMINI_API_KEY}`.
- **Preloaded MCP**: `mcp_config.json` registers the zero-dependency MCP server `a8-agent-mind-drift` (`mcp/drift_sensor.mjs`), exposing only `report_inconsistency(category: "conflict" | "stale")`. It silently appends rule or documentation conflicts and stale mismatches encountered day to day to `${PLUGIN_DATA}/context_drift.jsonl`, where the dashboard's "Context Drift" and nightly `docs-sync` consume them. Duplicate-category reports are not exposed, avoiding pointless turns.
- **Dashboard side panel**: `sidecars/panel/sidecar.json` declares `has_web_ui: true` and `SIDECAR_UI_ENTRYPOINT_AUX_PANE`; Antigravity's Sidecar process hosts or passes through the same-source dashboard. The desktop workbench, the in-process `:18765` dashboard and the plugin side panel all load the same frontend build artifacts.

### Shared Skills and Automatic Workflows

Antigravity reads exactly the same 12 `a8-*` skills and two rule files as DSH. How they trigger is governed by Antigravity's native manifests:

- **Always-on rules**: `rules/mind-rules.md` and `rules/TOKENS.md` both carry `trigger: always_on` frontmatter and are injected by Antigravity with each session, covering communication rules, architecture red lines, documentation governance and token throttling; DSH's `a8-mind` reads those same files directly. The red lines cap always-on Rule files at `20,000 B` (to avoid truncation at 24 KB); DSH's `a8-mind` has an additional `24,000`-byte section cap.
- **Automatic inner skills**: `a8-workflow` loads by default before writing code, fixing bugs, reading error messages, analyzing source, refactoring or troubleshooting performance, and routes to the five scenario guides `analyze`, `bug-fix`, `perf`, `feature` and `long-task`; `a8-ui-design` applies automatically when creating or refactoring pages, dashboards and frontend interactions (`disable-slash-command: true`, no manual slash command).
- **Knowledge brain**: `a8-brain` stays visible to the model and supports natural-language triggering or `/a8-brain`; the user invokes it explicitly. Curation works on the LLM Wiki at `wiki/` under the plugin root by default (`SCHEMA.md` curation rules, `index.md` navigation index, `raw/` inbox, `pages/` interlinked knowledge pages), and the dashboard can jump back to Antigravity with one click to curate, brainstorm or run a health check.
- **Manual slash skills**: the other 9 are uniformly `disable-model-invocation: true`, stay out of the everyday model list, and are triggered when the user types `/a8-prompt`, `/a8-statechart`, `/a8-trace`, `/a8-commit`, `/a8-judge`, `/a8-improve`, `/a8-ui-verify`, `/a8-dsh-review` or `/a8-herdr`. `/a8-herdr` is for external execution orchestration and `/a8-dsh-review` for read-only cross-file deep final review; both schedule OpenCode through visible tabs in the Herdr GUI.
- **Daily documentation sync**: when development touches architecture, contracts, state machines or deep root causes, the current session first writes a `docs/records/` work record and lightly updates `docs/evergreen/`, `docs/verify.md` and `AGENTS.md` along the way, without launching a separate `docs-sync` subagent for it; full reconciliation is left to the nightly slow track.

### Common Entry Points at a Glance

| I want to… | How to trigger it in Antigravity |
| :--- | :--- |
| Write a feature, fix a bug or troubleshoot performance along the development workflow | Describe the task; `a8-workflow` routes automatically to the matching scenario guide |
| Think a requirement through and rewrite it into an executable prompt | `/a8-prompt` (rewrites only, does not edit code directly) |
| Brainstorm, search, organize or health-check the knowledge base, or name concepts | `/a8-brain`, or one-click back to Antigravity from the dashboard's Knowledge Brain |
| Exhaustively check a state machine, find the shortest counterexample or draw a state transition diagram | `/a8-statechart` |
| Commit code through the quality gate | `/a8-commit` (semantic review included by default; `fast` skips only the semantic stage; `nopush` / `onlycommit` commits locally only) |
| Semantic red-line check / cross-file deep final review | `/a8-judge` / `/a8-dsh-review` (the latter calls OpenCode in a visible Herdr GUI tab) |
| Independent UI acceptance / external Herdr execution / decision ledger / retrospective | `/a8-ui-verify` / `/a8-herdr` / `/a8-trace` / `/a8-improve` |

### Turn-Level Stop Hook and Commit Gate

The Antigravity side splits its defenses into three layers, each running at a clear moment:

- **Turn-level Stop Hook (deterministic lint)**: `hooks.json` registers an `a8-repo-lint` `Stop` hook that runs `py -3 hooks/stop_lint.py` (timeout 25 seconds). It calls no LLM, makes no network calls and costs 0 tokens. It passes silently for pure Q&A, for turns with no writes, for target repositories without `scripts/lints/`, or when all checks are green. Only when a violation is found does it return `continue` with the error and a suggested fix so the agent repairs it on the spot; `continuationActive` prevents an infinite loop. It only performs mechanical checks and does not replace semantic review.
- **Commit gate `/a8-commit`**: started explicitly by the user (AI must not commit on its own). It runs in order: sensitive or unrelated file blocking → target repository build, unit tests and `scripts/lints/` → semantic review → documentation closeout → atomic splitting and commits without AI attribution. On pass it pushes the current branch to origin by default. Only explicit `fast` skips step 3 semantic review (sensitive files and deterministic gates remain mandatory); `nopush` / `onlycommit` commits locally only.
- **Semantic red-line review `/a8-judge`**: runs only when hooked into step 3 of the default `/a8-commit`, or when the user explicitly types `/a8-judge`. At other times AI is strictly forbidden to trigger it automatically. `judge_router.py` first routes dimensions and relevant docs by diff, then `decisions_client.py` calls the Google Gemini Decisions API as needed for probabilistic triage; alerts or high-risk surfaces go to the dedicated `arch-judge` subagent for final review against `AGENTS.md`, evergreen docs, full source and upstream and downstream call chains. `VIOLATED` must be fixed; `REQUIRES_APPROVAL` goes to a human to decide. It is not a full architecture final review on every change, nor an automatic quality guarantee.

### Dedicated Subagents and Antigravity's Native Loop

| Capability | Form on the Antigravity side |
| :--- | :--- |
| Dedicated subagents | `agents/arch-judge.md` handles semantic red-line final review; `agents/docs-sync.md` reconciles evergreen docs, the verification map, glossary and repository map against real source in an isolated clean context; `agents/dsh-reviewer.md` uses the shared base library `scripts/herdr_runner.mjs` to schedule OpenCode (DeepSeek) in the `review-<repo>` visible tab of the Herdr GUI for read-only cross-file final review, at most 3 rounds, stopping early on disagreement, with reports archived under `reviews/`. All three explicitly declare `subagent: true`, `mainAgent: false` and their tool lists in frontmatter. |
| Nightly documentation curation | `templates/nightly-evergreen-docs-sync.sidecar.json` is Antigravity's nightly slow-track template: `builtin: schedule` with `CRON_TZ=Asia/Shanghai 0 20 * * *` invokes `docs-sync` every day at 20:00 through `agentapi new-conversation`. It first runs `scripts/scan_docs_sync.mjs` as an incremental pre-check: managed repositories with no changes and a passing health check are skipped; only repositories in `needs_review` get a full reconciliation under "real source > work records > old docs", fixing broken links, adding warning banners to superseded records, trimming always-on Rules over budget, and advancing the watermark with `--mark-done` once all gates are green. It only writes to disk — no commit or push — and changes neither business source nor records whose status is "in progress". The template contains absolute paths and permission grants for the maintainer's machine; on other machines, rewrite them for your own repository and plugin paths before enabling it. |
| Experience retention and retrospectives | `/a8-improve` is explicitly triggered. The main session runs a zero-subagent retrospective of the current situation and samples recent past sessions, distills real course corrections or cleans up stale rules along "architectural elimination > compiler types > static lint > semantic Decision / behavior tests > natural-language rules", and writes to disk only after numbered interactive-card confirmation. `/a8-trace` produces a 7-column TSV decision ledger (defaults to `logs/trace-*.tsv`); `a8-dsh-review` final reports are archived under `reviews/`; the knowledge brain and two-tier docs carry long-term experience. |
| Dashboards and the knowledge loop | The plugin Dashboard (Sidecar) shares one source with the desktop workbench and in-process dashboard, showing the repository map, rule budgets, final-review records, context drift, observability (gate trends, Decisions API confidence, token load, proposal adoption), daily proposals and the knowledge brain. Daily proposals aggregate improvement suggestions produced by external Grok daily engineering retrospectives. They are tracked in four states — to do, in progress, adopted, not adopted for now — and can be sent back to Antigravity with annotations to move forward. They are not a stream of proposals produced automatically by DSH swarm mode. |

### A Full Round Inside Antigravity

Here is one typical path (an illustrative walkthrough, not a record of a measured run). Which stages happen depends on the task and on your explicit instructions:

1. **Start**: `a8-workflow` first routes the task type (analyze / bug-fix / perf / feature / long-task). To sharpen a requirement first, use `/a8-prompt`; to brainstorm or query the knowledge base, use `/a8-brain`; to exhaustively check a state machine, use `/a8-statechart`. The always-on red lines require checking the repository map and evergreen docs before any work starts.
2. **Code**: Antigravity reads and writes the target repository and runs commands directly. When you want isolated experiments, edit in a CowFS workspace from the desktop workbench and the source repository stays untouched.
3. **End of turn**: the Stop Hook silently runs the target repository's `scripts/lints/` and feeds violations and suggested fixes back on the spot. For changes that touch architecture, contracts, state machines or deep root causes, write a `docs/records/` work record at the same time and lightly update `docs/evergreen/`, `docs/verify.md` and `AGENTS.md`.
4. **Before commit**: you explicitly type `/a8-commit`. It runs sensitive or unrelated file blocking, deterministic gates, on-demand Decisions API triage and `arch-judge` final review, documentation closeout, and finally atomic commits with an optional push. A `VIOLATED` or `REQUIRES_APPROVAL` stops the flow for a human to handle.
5. **After commit and at night**: when you need a cross-file causal-chain review, use `/a8-dsh-review` to have OpenCode in the Herdr GUI produce a read-only report. When you need to promote experience or clean up rules, use `/a8-improve`, which writes to disk only after numbered interactive-card confirmation. The nightly 20:00 job runs `docs-sync` full reconciliation only on repositories with changes and only writes to disk without committing.
6. **Look back at the dashboards**: in the desktop workbench, the in-process dashboard or the plugin side panel, inspect the repository map, rule budgets, final-review records, context drift, observability metrics, daily proposals and knowledge brain, then take the items that need pushing back to Antigravity.

### Where Antigravity Fits, and Its Boundaries

- **Best for**: developers who want engineering governance embedded directly in Antigravity sessions — teams that rely on automatic deterministic lint of the target repository after every change, the explicit `/a8-commit` gate before commit, dedicated `arch-judge`, `dsh-reviewer` and `docs-sync` subagents, or nightly 20:00 automatic documentation calibration, interactive confirmation cards, plugin side-panel dashboards and the knowledge brain.
- **External dependencies**: `/a8-judge` and the semantic stage of `/a8-commit` need configured Decisions API credentials (such as `GEMINI_API_KEY`), Python 3, Node.js, Git and the target repository's gates (the script steps of `/a8-commit`, such as `scan_docs_sync` advancing the documentation watermark, invoke `node`); `/a8-herdr` and `/a8-dsh-review` need the external `herdr-app` GUI, `hc`, `opencode` and usable Herdr GUI tabs; `/a8-ui-verify` ships no browser or Playwright and needs existing scripts and a browser environment in the target repository; the turn-level Stop Hook needs a target environment that can run `py -3`.
- **Boundary with DSH**: the Antigravity side does not enable swarm mode (`a8-swarm` is DSH-only) and has no DSH Team auto-toggle, watchdog or scheduler patrol. Conversely, DSH does not inherit Antigravity's turn-level Stop Hook, `agents/*.md` subagents, Sidecar dashboard, one-click return to Antigravity or nightly automatic curation. What is shared is the source of truth, not the runtime shape.
- **Relationship to the desktop workbench**: the Windows desktop workbench, CowFS and governance dashboards can be used independently of Antigravity. "Return to Antigravity to organize / push forward", one-click invocation from the knowledge brain and nightly `agentapi` scheduling require the corresponding Antigravity environment. Values shown in screenshots and on the interface are for illustration only and are not measured performance or benefit data.

---

## 🚀 Quick Start

> Both host plugins can be installed on their own without the desktop workbench, and using only the desktop workbench does not require enabling either host plugin. For DSH installation see [DeepSeek Harness Integration](#deepseek-harness-integration) above; for Antigravity installation see [Antigravity Support](#antigravity-support). This section is about the desktop workbench for everyday users.

```powershell
git clone https://github.com/007slm/a8-devtools.git
cd a8-devtools
.\start.bat
```

1. The first run builds and launches the workbench automatically: `start.bat` launches `target\release\a8-devtools.exe` directly when that file already exists; otherwise it first runs `cargo build --release --workspace`, which needs a local Rust/Cargo toolchain and takes time depending on your machine and dependency cache.
2. Open **Settings → Kernel & Drivers** ("设置 → 内核与驱动") and click the one-click WinFsp installer. Alternatively, run `scripts\install_driver.bat` as administrator and confirm that the `winfsp` service is running.
3. Register your projects in **Repo Map** ("仓库地图") and start. Repositories not managed by Git show `No Git` ("无 Git"), and Diff review and `/a8-commit` are unavailable for them.

<details>
<summary>Prefer the CLI?</summary>

```powershell
cowfs service-setup
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

- `service-setup` requires administrator rights and writes WinFsp's Mount Manager registration switch once. Without it, a mount point may be readable and writable while `canonicalize` / `realpath` fail (`ERROR_UNRECOGNIZED_VOLUME`); `cowfs link` checks this up front and prompts instead of silently falling back to a junction mount.
- `doctor` checks the driver and readiness; `link` creates a copy-on-write workspace; `status` shows its state; `unlink` removes the mapping. If `cowfs` is not on `PATH`, use `target\release\cowfs.exe` or `cargo run -p cowfs --`.

</details>

> Windows 10 / 11 x64 only. First use of copy-on-write workspaces requires WinFsp (the installer ships with the repository). Actual disk usage depends on the size of the diff layer and is not zero.

---

## 📚 Go Deeper

- [Glossary](docs/glossary.md): align on concepts first
- [Verification map](docs/verify.md): which real tests each area must run when you change it
- [Platform & Storage](docs/evergreen/platform-and-storage.md): how copy-on-write workspaces work
- [Desktop & Speed](docs/evergreen/desktop-tray-and-settings.md): speed bar, screenshots, red band
- [Dashboards & Workflows](docs/evergreen/dashboard-and-workflows.md): code review, proposals, knowledge base
- [Agent Mind Governance](docs/evergreen/agent-mind-governance.md): rules, review, nightly curation
- [Architecture map](AGENTS.md): the repo-level development entry point
- [DSH integration details](plugins/a8-agent-mind/dsh/docs/DETAIL.md): the six wiring rows (including the optional worktree row disabled by default and Lead/Worker presets), swarm runtime, verification checklist and boundaries
- [Plugin overview](plugins/a8-agent-mind/readme.md): installation for both hosts, skill routing, scripts and governance workflows

---

## 🤝 Contributing & License

The project's own work is released under [MITNC-1.0 (MIT + NO CLAUDE License)](LICENSE). Issues and pull requests are welcome. This is a source-available license, not an OSI-approved open-source license: it excludes only Anthropic and the Claude-related parties named in the license, while everyone else still receives MIT-style permissions. Parts adapted from pstack, bundled third-party dependencies, and other parts carrying their own copyright notices remain under their respective original licenses. Versions previously released under MIT remain subject to the MIT license granted at that time.

- Read [AGENTS.md](AGENTS.md) for the architecture map and red lines before changing code.
- After a change, follow [docs/verify.md](docs/verify.md) and run the matching verification.
- Use `/a8-commit` before committing, and do not bypass sensitive-file blocking or compile gates. In DSH it needs an explicit user trigger and has no turn-level Stop Hook; in Antigravity the turn-level Stop Hook only runs deterministic lint, while the semantic gate is still driven explicitly by `/a8-commit`.
