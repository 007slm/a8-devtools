<div align="center">

# a8-devtools

**English** · [简体中文](README.md)

**A Windows development workbench and swarm mode for DeepSeek Harness (DSH) users**

[![DSH Bundle](https://img.shields.io/badge/DSH%20bundle-%40a8%2Fdsh--agent--mind%400.3.0%20private-4D6BFE.svg?style=flat-square)](plugins/a8-agent-mind/dsh/package.json) [![Workbench](https://img.shields.io/badge/Workbench-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20Node.js-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Local-first](https://img.shields.io/badge/Local--first-local%20assets%20%2B%20external%20AI%20services-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Swarm it: hand independent workflows to a team, move them forward in parallel, and keep the evidence on one shared board.**

For DSH users: install the swarm bundle in this repository and let the Lead split up the work, dispatch workers, and handle acceptance in one place. Skills and rules share one source of truth with Antigravity.<br/>
For Windows developers: the same repository also ships a native desktop workbench, copy-on-write workspaces, code review, and governance dashboards.

**Independent open-source project notice**: a8-devtools is not an official DeepSeek product and has no official endorsement. It is a third-party community integration. The names and rights of DeepSeek Harness and DeepSeek belong to their respective owners.

</div>

## Contents

- [Why it matters for DSH users](#why-it-matters-for-dsh-users)
- [Quick start for DSH](#quick-start-for-dsh)
- [Swarm it: swarm mode](#swarm-it-swarm-mode)
- [DSH capabilities](#dsh-capabilities)
- [Windows development workbench](#windows-development-workbench)
- [Quick start for the workbench](#quick-start-for-the-workbench)
- [Go deeper](#go-deeper)
- [Contributing and license](#contributing-and-license)

## Why it matters for DSH users

a8-devtools is not another chat wrapper and it is not a second IDE. It puts three things that complement native DSH capabilities into one in-repo bundle, and it is upfront about the boundaries:

- **Turn independent work into parallel teamwork**: Select the **Swarm mode** preset ("蜂群模式" in the DSH UI) and the Lead uses DSH's native Team task board to break down work, assign it, and accept results. Each worker owns a slice, so not everything has to wait behind the main conversation.
- **Give long tasks a goal and a clean handoff**: For complex tasks, the Lead uses native Goal mode to anchor the acceptance criteria and checks the board and evidence every round. Tasks, write scopes, and results stay on the shared board instead of passing through chat memory.
- **Bring engineering discipline into DSH**: Development workflow, UI craft, exhaustive state-machine checks, decision ledgers, commit gates, and retrospectives are all in the skill catalog. Always-on rules read the shared source of truth directly, so there is no DSH-only copy to maintain.
- **Not "fully automatic"**: Process-only skills travel across hosts well. Skills that touch external engines, review APIs, or commits each have their own dependencies. Availability and limits are laid out in full below.

If you are a Windows developer who only wants desktop tools, jump to the second act: [Windows development workbench](#windows-development-workbench). The two entry points do not depend on each other.

## Quick start for DSH

> Installing the DSH bundle alone does not require building the desktop workbench or installing WinFsp. For capabilities that rely on external scripts, see [DSH capabilities](#dsh-capabilities).

### Know this before installing

- **Location and identity**: The bundle lives at `plugins/a8-agent-mind/dsh/` in this repository. Its package is `@a8/dsh-agent-mind`, version `0.3.0`, with `private: true`. It is **not published to npm or a plugin marketplace**, and you **cannot copy out `dsh/` and distribute it on its own**: at runtime it also looks upward for the repository's `skills/` and `rules/`.
- **Versions and defaults**: Existing sessions stay pinned to the plugin and preset versions loaded when they started; they do not hot-swap after an update. Installing the bundle also does not change your profile's default preset for you.

### Install it and see it in five steps

1. **Clone this repository locally** (skip if you already have a local clone).
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   ```
2. **Install the bundle in DSH** (either route):
   - Open DSH's **Plugins** page → **Add plugin** → select `plugins/a8-agent-mind/dsh/` inside the repository;
   - Or have DSH call `plugin_manager`'s `install_bundle` with the target set to `plugins/a8-agent-mind/dsh/`.
3. **Check the installation result**: success returns `application: applied`. Any other status does not count as success.
4. **Restart DSH and open a new session**: Restarting is the safe route; **a new session is required**. Existing sessions do not hot-swap plugins or rules, so be sure to start a fresh session after the restart.
5. **Select the agent preset**: In the new session, choose **Swarm mode** ("蜂群模式" in the DSH UI). A new session defaults to Swarm mode only when the profile sets `agent-preset-registry.selectedDefault: a8-swarm`. The repository maintainer's local desktop profile is configured that way; other installations or profiles should select it manually. You can switch back to **Standard** at any time.

### How to confirm it is active

No single command can prove this for you. After installing, check each item in a **real new session**:

| Check | What you should see |
| :--- | :--- |
| Model-visible skills | Only three a8 skills are visible day to day: `a8-workflow`, `a8-ui-design`, and `a8-brain`. The first two are loaded by the model as the task requires; by skill discipline, `a8-brain` is invoked explicitly by you. |
| Manual skills | Typing a manual gesture such as `/a8-prompt` enters the matching skill body instead of sending ordinary chat text. To try the commit gate, use `/a8-commit nopush` (it does run the gates and, if they pass, only creates a local commit). |
| Always-on rules | Ask the model to restate the first interaction rule; it should reproduce the "Human-AI collaboration and interaction rules" section from `rules/mind-rules.md`. |
| Swarm preset | The system prompt should begin with `你是 A8 蜂群模式的团队负责人（Lead）` ("You are the team lead (Lead) for A8 Swarm mode"). The first-turn toolset should include `team_task_*`, `subagent`/`subagent_fork`, `interrupt_agent`, `create_goal`/`get_goal`/`update_goal`, and so on. A Standard session should not inject the A8 Swarm prompt section, and `swarm_run` should no longer appear. |

If you see `a8-agent-mind: skills directory not found` or `rules/mind-rules.md not found`, first check that you installed from the full repository and that you opened a new session. These are acceptance checks, not an end-to-end test result already confirmed; see [Verified and not yet verified](#verified-and-not-yet-verified).

### How skills are invoked

- **3 model-visible**: `a8-workflow`, `a8-ui-design`, `a8-brain`. Day to day the model sees only skill names and descriptions; bodies load on demand. Although `a8-brain` is visible, skill discipline requires the user to trigger it explicitly.
- **9 hidden manual skills**: `a8-prompt`, `a8-statechart`, `a8-trace`, `a8-commit`, `a8-judge`, `a8-improve`, `a8-ui-verify`, `a8-dsh-review`, `a8-herdr`. They stay out of the everyday model-callable list and are triggered by the user typing the matching `/a8-*` gesture in DSH. Among them, `a8-herdr` is strictly forbidden from invoking itself inside the DSH host.
- **Swarm mode is not a command**: The entry point is the **Swarm mode** agent preset (`a8-swarm`), not a `/swarm` command, and there is no `swarm_run` tool. The `/plan`, `/swarm`, and `/goal` mentions inside `a8-prompt` are only examples copied into other workflows; they are not commands provided by this bundle.

## Swarm it: swarm mode

> **Hand independent workflows to a team, move them forward in parallel, and keep the evidence on one shared board.**

Swarm mode is a separate agent preset, registered as `a8-swarm`, that only takes effect in DSH. It does not replace Standard and it is not a new tool: DSH natively provides the task board, subagents, messaging, interruption, and Goals. This plugin provides the Lead's way of working, a runtime that turns Team on and off automatically, a watchdog, and scheduler patrols. Swarm mode is not enabled on the Antigravity side.

```mermaid
flowchart TB
    U["You: define the goal, scope, and acceptance criteria"] --> L["Lead: break down, build the board, assign work, review, integrate, final verification"]
    L -->|"team_task_* builds and accepts tasks"| B["DSH native Team task board"]
    L -->|"assign independent workflows"| W["DSH native workers: subagent / subagent_fork"]
    W -->|"deliver implementation and evidence"| B
    B -->|"accepted on evidence, then completed"| L
    G["DSH native Goal and Goal Round"] -.->|"persistent goals and automatic continuation for complex tasks"| L
    R["a8-swarm-runtime plugin runtime"] -.->|"reminders only"| L
    R -.->|"requests interruption only"| W
```

### How it differs from a single chat agent

| Dimension | Single chat agent | Swarm mode |
| :--- | :--- | :--- |
| Division of work | One main conversation investigates, edits, and verifies by itself. | The Lead does not implement by default: concrete implementation goes to workers, while the Lead breaks down work, assigns tasks, reviews, integrates, and runs final verification. |
| Handoff | Relies on chat context and verbal summaries. | The shared task board records goals, acceptance criteria, `write_scopes`, `blocked_by`, and status, so handoffs are visible and verifiable. |
| Parallelism | Even unrelated work tends to wait in line. | Independent workflows with mutually exclusive write scopes move at the same time; the same file, real writes to shared environments, or explicit dependencies still run serially. |
| Long tasks | The user has to nudge round after round. | For complex multi-round tasks, the Lead explicitly creates a Goal and DSH Goal Rounds continue automatically. Each round is reconciled against `get_goal` and `team_task_list`, and work is only marked complete when acceptance criteria are met. |

### What DSH provides and what the plugin adds

| Capability | Provided by | What it does and where the boundary is |
| :--- | :--- | :--- |
| Team task board | Native DSH | `team_task_create`, `team_task_get`, `team_task_update`, and `team_task_list` provide the shared board, dependencies, write scopes, and status. The plugin does not build a second DAG; the runtime only reads task counts during patrols. |
| Subagents and member coordination | Native DSH | `subagent` / `subagent_fork` execute tasks, and `send_message` / `list_agents` / `interrupt_agent` handle communication and correction. The preset sets `maxDepth` to 1, so workers cannot nest teams. |
| Goal mode | Native DSH | `create_goal` / `get_goal` / `update_goal` and Goal Round continuation are provided by DSH. Whether a Goal is worth creating is the Lead's judgment; the plugin runtime neither creates Goals nor drives continuation. |
| Separate preset | Native `agent-preset` + plugin persona | Registers a separate `a8-swarm` preset, shown in the UI as **Swarm mode**: the plugin supplies the Lead prompt prefix, and the tool rows come from native DSH. There is no `workflow-ptc` / `tool-workflow`, which avoids a second concurrency orchestration path that could bypass the task board; there is no `swarm_run`; and Standard is not changed. |
| Automatic Team toggling | Plugin's own runtime | Recognizes an `a8-swarm` root session and turns Team on automatically. When you switch to another preset, it turns Team off and clears its state without touching Team state that already exists in Standard. The aim is to have Team tools from the first turn; actual first-turn assembly still needs verification in a new session. |

Two more mechanisms come from the plugin's own runtime, not from native DSH:

- **Watchdog `SwarmWatchdog`**: A deterministic timer, not an LLM. Every 15 seconds it inspects subagents under the swarm root. After **10 consecutive minutes with no host-observable activity**, or once total runtime reaches **30 minutes**, it invokes the native interrupt. If synchronous interruption fails, it retries with backoff, up to 3 times, then records a failed state. It only interrupts: it does not repair or reassign, judge output quality, or edit the task board. It may interrupt a worker that has emitted no host events for a long time while still working normally on external systems; follow-up is up to the Lead.
- **Scheduler reminders `SwarmScheduler`**: They apply only to `running` swarm root sessions that have an `active` and `armed` Goal. When active workers stay below the parallelism target for **2 minutes** (default target `min(4, host capacity limit)`), the scheduler injects one patrol reminder at the Lead's next step, with the running worker count, capacity, and task-board counts. Cooldown per root is **10 minutes**. It only reminds: it does not create tasks, start or stop workers, or change Team, and it does not verify that parallelizable work actually exists. The Lead may ignore it after explaining a real serial dependency or an exclusive resource.

The watchdog handles interrupting members that appear stalled; the scheduler reminders surface possible under-saturation. Division of work, backfilling, and when to use Goals are persona workflow discipline, not hard runtime enforcement, and they do not guarantee results. Models can misjudge. The Lead must still use `list_agents`, `send_message`, and `interrupt_agent` proactively to handle anomalies, and remains responsible for final verification and delivery.

### Team size and division of work

Rapid teaming here does not mean unlimited expansion. It means **forming a team quickly around independent workflows and backfilling promptly when members finish or drop out**. Do not pad the headcount just to hit a number.

- **Pure factual Q&A** (no reading the repository, no file edits, no multi-step verification): the Lead answers directly.
- **Small changes, a single file, or one simple investigation**: at least 1 worker.
- **Medium tasks**: 2–4 workers, depending on the independent workflows.
- **Complex tasks**: when there are enough independent workflows, keep 4–6 active workers in Goal mode, or adjust to host capacity. If there is not enough independent work to go around, do not force the headcount.

How the Lead and workers cooperate day to day:

- **The Lead owns final delivery**: The Lead breaks down work, builds the board, assigns tasks, reviews, integrates, and runs final verification. Normally the Lead picks up only integration, review, and acceptance tasks and does not implement by default. Only when every worker is blocked or has failed does the Lead take over implementation, recording the reason on the task board. The Lead owns the evidence, integration, final verification, and the answer; that responsibility cannot be pushed onto workers.
- **Workers implement**: Each task states its goal, acceptance criteria, `write_scopes`, and `blocked_by` on the shared board. Write scopes do not overlap; ordering is expressed through dependencies, not verbal agreements. Workers cannot nest teams.
- **Keep backfilling and reuse people**: A worker finishing, failing, being interrupted, or going idle is a dispatch signal. The Lead first verifies completed work on the board, then closes, reassigns, or starts the next batch, rather than waiting for everyone to finish. Reuse inactive specialists with `send_message` according to their expertise instead of starting someone new every time. A confirmed blocking defect is split into an independent fix task and an independent verification task with disjoint write scopes; an unconfirmed candidate first gets a minimal verification task.
- **Acceptance looks at evidence**: Judge against user goals and acceptance criteria. Check reviewable evidence such as code diffs, test command results, counterexamples, or documents. A worker's written claim does not count as a pass, and the number of active workers or reports does not substitute for delivery quality. At wrap-up, close relevant members and clean up temporary tasks.

### Complex tasks and Goals

The Lead first does an initial breakdown and creates tasks on the task board, then decides whether to enter Goal mode. Create a Goal only for work that needs **at least 2 workers or at least 2 independent workflows**, or is expected to take multiple automatic rounds or phases to accept. A single-file small fix or a small task that can be finished in one round does not get a Goal; using Team does not automatically create one.

A Goal's `objective` states the completion target, scope, and criteria in a verifiable way. Keep only one current goal per session. If an unfinished goal already exists, do not create another or overwrite it. Do not resume a goal that the user paused, that is blocked, or that was restored or forked, unless the user explicitly asks to continue.

At the start of each automatic Goal Round, the Lead first compares the goal, acceptance criteria, and real evidence using `get_goal` and `team_task_list`. If the criteria are not met, keep assigning tasks or workers; only when they are met does the Lead call `update_goal complete`. A task may be marked blocked only when the same blocker persists for the number of consecutive rounds required by the tool (default 3) and a concrete reason is stated. Goal does not replace the task board. Whether to create a Goal and whether criteria are truly met are the Lead's semantic judgments, not an independent evaluator, and not a runtime guarantee of automatic completion.

### How a complex task runs

Take "add idempotency and retry boundaries to an order service's payment callbacks without breaking the existing order state machine" as the example (an illustrative walkthrough, not a record of an actual run):

- **You · state the request**: Select Swarm mode and give the goal, the existing behavior that must not break, and the acceptance criteria: duplicate callbacks are not processed twice, retries have a cap and backoff, and existing state transitions do not regress.
- **Lead · build the board and set the goal**: First map the boundaries, then create tasks on the Team board stating write scopes, dependencies, and evidence requirements. After judging that multiple parallel rounds are needed, create a Goal before dispatching and write the acceptance target into `objective`.
- **Lead · dispatch to 4 workers in parallel (illustrative)**: Each of these four workflows has its own write scope, and none competes for the same files:
  - **Idempotency fix**: Change only the callback entry point and its unit tests; return the diff and test output.
  - **Retry guard**: Change only the retry module; return configuration, boundary cases, and test results.
  - **State-machine verification**: Write only an independent JS/TS state model; use deterministic BFS to exhaustively explore branches such as duplicate callbacks and retry exhaustion, and return the shortest counterexample.
  - **Read-only inventory**: Map legacy retry parameters, callers, and external protocol constraints, and produce a risk list.
- **Lead · accept and backfill**: Check whether diffs stay in scope, whether tests truly assert the acceptance criteria, whether the counterexamples hold, and whether the risk list points to real call chains. Immediately split any confirmed blocking defect into an independent fix task, and assign a separate verification task that does not write the same scope. If a worker is stuck, communicate to correct course; if it goes off track or stalls, use `interrupt_agent`. If independent tasks remain available but the active count is low, review backfilling guided by the scheduler reminder. If only genuine serial integration or an exclusive environment is left, explain why and do not backfill.
- **Lead · integrate and run final verification**: Merge the fixes, recheck the state-machine counterexamples and the risk list item by item, then verify duplicate callbacks, concurrent reentry, the retry cap, and regressions in the original state machine. Check the code, command output, and documentation; do not treat a worker's "done" as acceptance. The Lead delivers in the end and states plainly what was implemented, what risks remain, and which boundaries were not covered.

### When it is actually faster, and when it is not

The repository contains **no benchmark** of DSH swarm mode against a single agent for elapsed time, throughput, tokens, cost, or success rate. This section therefore discusses only mechanisms and conditions; it gives no percentage or multiplier promises. Being faster is not a property built into a switch. It is the result of the mechanisms below holding under the right conditions.

**Where there is a chance to reduce waiting, queuing, or rework**

- **The task splits into independent workflows whose write scopes are either mutually exclusive or can be isolated**: source fixes, test design, state-machine counterexamples, and caller inventory can move at the same time, which may shorten wall-clock waiting.
- **There is a steady supply of ready work on the board**: When a worker finishes or goes idle, the Lead immediately reviews, reassigns, or reuses inactive specialists, reducing the gap of "waiting for everyone to finish before dispatching the next batch." This depends on the Lead following the discipline; it is not a scheduling guarantee.
- **The task spans many rounds and tends to drift**: Goals persist the objective, and the shared board holds tasks and evidence. That reduces goal drift across rounds, repeated briefings, and lost handoffs.
- **A worker shows no host activity for a long time**: The deterministic watchdog can interrupt a likely-stalled member, reducing continued occupancy of a concurrency slot. It does not judge output quality; reassigning and fixing are still the Lead's job.
- **Rules share one source, skills load on demand**: One shared source of truth for rules reduces duplicate maintenance. Skill bodies load on demand, reducing the context occupied by unused skill text.

**When it will not be faster, and may be slower or more expensive**

- **The task is strongly serial**: The same file or write scope, real writes to a shared environment, or an explicit `blocked_by` can only queue. Forcing a split creates conflicts, rework, and integration overhead.
- **The task is small or the requirements are unclear**: Forming a team, building a board, writing task briefs, reviewing, and integrating all carry fixed costs that can outweigh the benefit. For a small change, 1 worker is enough; for pure factual questions, the Lead answers directly.
- **Parallelism takes more model calls**: Each worker consumes extra tokens and spend. Real wall-clock time also depends on model response times, external API rate limits and latency, host capacity, and tool time. Total cost may rise.
- **Integration and acceptance become the bottleneck**: The more workers produce, the more the Lead has to review diffs, resolve conflicts, check evidence, and run final verification. Evidence that does not meet the bar adds rework.
- **Always-on rules still occupy context**: `a8-mind-rules` is currently about 18 KB and is carried in relevant model requests, continuously occupying input budget. Byte count is not token count, but it does consume context. On-demand loading only saves the unused skill bodies.
- **Quality gates trade time and cost for risk control**: `/a8-commit` and similar gates may run builds, unit tests, lint, semantic triage, or final review, even several rounds of repair. Their value is traceable evidence and fewer blind pushes, not a measured speedup.

**The decision is simple**: If you can carve out independent workflows, keep writes from colliding, and verify each result on its own evidence, a larger team is worth it. If the task is small, tightly coupled, or the acceptance criteria are still unclear, a smaller team is the better deal. Evaluate the payoff against your own tasks, models, host capacity, and bill.

## DSH capabilities

The bundle catalogs **12 skills**, but being in the catalog is not the same as working out of the box in DSH. First see how it is actually wired into DSH, then look at each skill's purpose and dependencies by scenario.

### The four bundle implementations

| Integration row | Source | What it does |
| :--- | :--- | :--- |
| `a8-skill-root` | Native DSH `skill-filesystem` | Mounts the plugin's shared `skills/` into the skill root. At the start of a model session only the names and descriptions of visible skills are shown; bodies load on demand. |
| `a8-mind` | Plugin `index.js` | Reads the shared `rules/mind-rules.md` and `rules/TOKENS.md` directly and registers the always-on system prompt segment `a8-mind-rules` (`order: 150`, byte cap 24,000). |
| `a8-swarm-runtime` | Plugin's own host runtime | Turns Team on and off automatically for `a8-swarm` roots; runs the watchdog `SwarmWatchdog` and the scheduling patrol `SwarmScheduler`. The task board, subagents, and Goals remain native capabilities. |
| `preset-a8-swarm` | Native DSH `agent-preset` + plugin persona | Declares a separate `a8-swarm` preset: the Lead persona for **Swarm mode** plus DSH native tool rows. It does not replace Standard, contains no `workflow-ptc`/`tool-workflow`, and no longer has `swarm_run`. |

### Always-on rules, on-demand skills, and shared sources

- **Always-on rules**: `a8-mind-rules` merges `mind-rules.md` and `TOKENS.md` into the system prompt. They currently total about **18 KB (18,228 bytes)**, below the 24,000-byte cap, so truncation has not been triggered. Every relevant model request still carries them, though, consuming real context budget. It reads the rule files shared by Antigravity and DSH directly, not a DSH-only copy.
- **On-demand skills**: The bundle catalogs 12 `a8-*` skills. Only **3** are visible to the model day to day: `a8-workflow`, `a8-ui-design`, and `a8-brain`. The other **9** are hidden from the model's everyday list by their frontmatter and can only be triggered by the user typing slash commands. Each skill's body loads on demand.
- **Two host entry points**: Antigravity and DSH **share the `skills/` and `rules/` sources of truth, each with its own host entry**. Antigravity keeps its own manifest, Stop Hook, configuration, and `agents/*.md`; DSH uses the separate bundle `dsh/`. This is not "two IDEs sharing one plugin," and DSH itself is not an IDE.

### Development workflow and UI craft

| Skill | What it does | DSH notes |
| :--- | :--- | :--- |
| `a8-workflow` (model-visible) | Main development workflow controller: read it before writing code, fixing bugs, reading source, refactoring, or troubleshooting performance, then follow one of five scenario guides: `analyze`, `bug-fix`, `perf`, `feature`, or `long-task`. | Pure instructions, the most portable across hosts; can be skipped for 1–2 line text or config tweaks and pure Q&A. |
| `a8-ui-design` (model-visible, no slash command) | UI design and visual craft guidance: structure and aesthetic standards for new or refactored pages, dashboards, layout and typography, and interactive cards. | Pure instructions, loaded on demand with UI tasks; skipped for pure backend or CLI work. |

### Thinking it through, checking thoroughly, and keeping evidence

| Skill | What it does | DSH notes |
| :--- | :--- | :--- |
| `a8-brain` (model-visible; explicit trigger by discipline) | Personal LLM Wiki knowledge brain: brainstorming, naming and reframing concepts, organizing material into the wiki, and knowledge health checks. | Generic file tools can read and write the Wiki (default `wiki/` under the plugin root; `wiki_dir` in `config.json` can point it elsewhere). DSH has not ported the Antigravity panel or one-click invocation; full wiki ingestion and health checks have not been verified end to end. |
| `a8-prompt` (manual `/a8-prompt`) | Deepens rough ideas beforehand and rewrites them into executable prompts; it digs deeper without widening scope, stops immediately after rewriting, and does not edit code directly. | Pure instructions; the rewritten result can be delivered as ordinary text. `/plan`, `/swarm`, and `/goal` in the text are examples for other workflows, not commands of this bundle. |
| `a8-statechart` (manual `/a8-statechart`) | Turns high-risk concurrency, protocol, or multi-phase state machines into JS/TS models, uses deterministic BFS to exhaustively check safety issues, deadlocks, traps, and dead branches, and generates a Mermaid diagram plus shortest counterexamples. It does not prove strong fairness. | Runs directly on Node.js using built-in modules only, with zero third-party dependencies. The model writes the state model itself. Example paths are hardcoded to the maintainer's machine. Mermaid rendering in DSH chat is unverified. |
| `a8-trace` (manual `/a8-trace`) | Development decision ledger in TSV: read-only reconstruction after the fact, or notes recorded live as work proceeds. Seven fixed columns capture tradeoffs, trial and error, rollbacks, evidence anchors, and risks. Defaults to `logs/trace-*.tsv` in the target repo; includes TSV cleanup and protection against spreadsheet formula injection. | Pure instructions plus file writes, which DSH's file and shell tools can carry. Retrospective mode strictly forbids modifying production source code. |

### Commit gates and retrospectives

| Skill | What it does | DSH notes |
| :--- | :--- | :--- |
| `a8-judge` (manual `/a8-judge`) | Semantic architecture red-line judge: after routing, calls the Google Gemini Decisions API for probabilistic triage. On alerts or high-risk surfaces, `arch-judge` performs final review using documents and call chains. | Manual only, or as step 3 of the default `/a8-commit` flow. Requires Python 3, Git, and configured Decisions API credentials. Judge roles need adaptation, and the full three-stage flow is still awaiting acceptance testing in DSH. |
| `a8-commit` (manual `/a8-commit`) | Pre-commit quality gate: block sensitive or unrelated files → build, unit tests, lint → semantic review → documentation closeout → atomic commit/push. `fast` skips only semantic review; `nopush`/`onlycommit` commit locally only. | Triggered only explicitly by the user; no automatic Stop Hook is attached. Requires Git, Node, Python 3, the target repo's gates, and API credentials when needed. It stops for a human decision when there is risk. The full six-step flow is still awaiting acceptance testing in DSH. |
| `a8-improve` (manual `/a8-improve`) | Engineering retrospective: from the current situation and recent past sessions, distills real course corrections into safeguards, rules, or lint, and removes stale or duplicate rules. It writes to disk only after a human confirms numbered proposals. | Pure instructions, explicitly triggered. DSH delivers a card with `present` or simply gives file paths, rather than using Antigravity embedded cards. Actual file writes and the scope of past-session retrieval have not been verified end to end. |

### External execution and browser verification

| Skill | What it does | DSH notes |
| :--- | :--- | :--- |
| `a8-dsh-review` (manual `/a8-dsh-review`) | Read-only final review of cross-file causal chains, state machines, and documentation consistency: at most 3 rounds, stops early on disagreement, and archives reports under `reviews/`. | **Not a native DSH capability**: it currently depends on Herdr GUI + OpenCode + Antigravity's `dsh-reviewer`, and that subagent has not been ported to DSH. The DSH in its name does not mean it is built into DSH. |
| `a8-ui-verify` (manual `/a8-ui-verify`) | Real-browser UI automation verification and screenshot acceptance workflow: scripts go in `scripts/tests/ui-verify/` in the target repo, and artifacts go under `logs/ui-verify/`. | Process only: **no browser or Playwright is bundled**. Requires existing UI scripts in the target repo, browser dependencies, and a startable service. Heavy automation is used only when explicitly requested. |
| `a8-herdr` (manual `/a8-herdr`) | External execution orchestration: hands heavy execution to interactive OpenCode (DeepSeek) in visible tabs of the Herdr GUI (`herdr-app`), with the main session reviewing the core code personally. | **Explicitly forbidden from calling itself inside the DSH host**; the skill spells out that self-nesting is strictly prohibited in DSH. Depends on external `herdr-app`, `hc`, `opencode`, and a GUI. Being in the catalog does not mean it works in DSH, and it is not a DSH swarm capability. |

### Not yet ported to DSH, and usage boundaries

| Area | Actual boundary |
| :--- | :--- |
| Automatic hooks | DSH does not attach Antigravity's turn-level Stop Hook; `hooks.json` has no effect. Mechanical lint belongs to step 2 of `/a8-commit` and repository gates, and does not intercept every turn automatically. |
| Manual triggers and nightly curation | The DSH bundle does not wire up the nightly 20:00 `scan_docs_sync.mjs` / `docs-sync` curation as an automatic flow; when needed, the relevant scripts can still be run manually in the repository. Commits, retrospectives, and documentation closeout are triggered explicitly by the user. |
| Semantic review routing | The semantic stage of `/a8-commit` is routed by `judge_router.py`. Only matched dimensions are triaged by `decisions_client.py` using configured Decisions API credentials; only alerts or high-risk surfaces proceed to `arch-judge` final review against documents and call chains. It does not run the full architecture final review every time. |
| Commit dependencies and role adaptation | Requires Python 3 (for example `py -3`), Git and in-repo scripts, Node, the target repo's build, unit-test, and lint gates, and a configured `config.json` or `GEMINI_API_KEY`. `arch-judge` has no native port; it is adapted by a generic `subagent` carrying its role and red lines. After passing, the default is to commit and push the current branch to origin. This is not an automatic guardrail or a guarantee of fully automatic quality, and it adds time and cost. |
| Unported subagents and dashboards | `agents/arch-judge.md`, `dsh-reviewer.md`, and `docs-sync.md` still follow Antigravity's frontmatter contract and have not been ported as native DSH subagents. The `sidecars/panel` dashboard, Brain's Antigravity panel, and "return to Antigravity to organize" have not been ported. `<agent-embed>` belongs only to Antigravity; DSH uses plain Markdown or `present`. |
| External engines and browsers | `a8-dsh-review` depends on Antigravity's `dsh-reviewer`, Herdr GUI (`herdr-app`), and OpenCode. Running it as-is still needs those external environments, or a future rewrite as a DSH `subagent`. `a8-herdr` is strictly forbidden from self-invocation in DSH. `a8-ui-verify` bundles no Playwright, and no `browser` subagent is declared in the preset, so the host must provide one or you use scripts already in the target repo. |
| Paths, rendering, and platform | The `a8-statechart` scripts have zero third-party dependencies, but example paths are hardcoded to the maintainer's machine. Script examples in `a8-commit` likewise need real paths substituted. Mermaid rendering in DSH chat is unverified. The bundle is a Node.js/JS adapter layer and has so far been verified only on Windows. |

### Verified and not yet verified

- **What has been tested**: **14 unit tests pass** in `swarm-runtime.test.mjs`. The 12 skill directories and their visibility, the merged rule size of about 18 KB, the bundle's static structure, and local links were also checked. These 14 tests are **runtime wiring tests with a fake ctx**, covering automatic Team toggling, watchdog interrupt calls and failure backoff, scheduler reminders and cooldown, and related logic. They **do not mean that a real new DSH session, real long-running interruption, Goal continuation, or scheduling behavior has passed end-to-end acceptance, and they are not performance evidence**.
- **What you need to confirm in a real new session**: whether first-turn tool assembly includes native tools such as `team_task_*`; whether Standard does not inject the A8 Swarm prompt section; whether all 9 manual skills inject their bodies on slash gestures; whether a real model follows the Lead workflow and Goal judgment; whether, after a scheduler reminder is rendered, the Lead backfills or explains a serial reason; whether real 10-minute inactivity or 30-minute total runtime triggers interruption; and whether Goal Round automatic continuation and worker handoffs run smoothly. Old sessions do not hot-swap, so you must open a new `a8-swarm` session to verify. Until each of these items is confirmed, they cannot be described as completed end-to-end acceptance.

## Windows development workbench

Second act: if what you want is local developer tooling on Windows that you can see and touch, the desktop workbench and filesystem in this repository are still fully available. **It and the DSH bundle are two separate entry points**: DSH users do not have to build the workbench first, and workbench users do not have to enable DSH to use copy-on-write workspaces and dashboards.

- **Copy-on-write workspaces with CowFS**: Built on WinFsp, CowFS overlays a read-only source repository with a virtual workspace. Unmodified files are read directly from the source. The first time a workspace writes a file, that file is copied into the workspace's own diff layer; deleting a file writes a deletion marker. Each workspace therefore has independent changes, the source repository is never rewritten, and you do not need a full copy of the repository for every variant. Actual disk usage depends on the size of the diff layers. A `bindflt` kernel direct mapping is also available (`cowfs link --direct`); it is transparent passthrough, not the same as copy-on-write isolation. `cowlink_overlay.dll` also shows a badge for active workspace directories in Explorer; IDEs and build tools inside the workspace cannot see internal directories such as `.cowdiff`.
- **Repository map and governance dashboards**: Register multiple repositories' paths, roles, Git status, document counts, and cross-repo dependencies. The desktop app lets you review rule budgets, governance and repository documents, final-review report archives, context drift, observability data, and daily proposals. It also provides a code review desk for reviewing Git diffs file by file, writing line-level comments, and assembling Markdown review feedback.
- **Knowledge brain**: A local LLM Wiki, stored by default under `plugins/a8-agent-mind/wiki/`, made up of a raw-material inbox, interlinked knowledge pages, an index, and logs. You can browse it in the desktop dashboard and go back to Antigravity to organize or brainstorm. It belongs to the desktop workbench and Antigravity ecosystem; inside DSH you can read and write the files, but this panel is not available.
- **Native desktop capabilities**: A Rust + Tauri 2 desktop app with a transparent taskbar network-speed bar, tray, launch at login, `Ctrl+Alt+A` frozen multi-monitor screenshots with annotation, and local Hosts editing with DNS cache refresh. It can also monitor specified remote-access or shared-control processes and show a red flowing band along the top edge of the taskbar when one is detected. The band is visible only on the local machine and does not appear in screen shares or captures. Background probes and external commands follow a zero-console-flash design using native Win32 APIs or `CREATE_NO_WINDOW`.
- **Daily proposals**: Collects improvement proposals produced by Grok's daily engineering retrospectives. They are tracked in four states: to do, in progress, adopted, and not adopted for now. You can take annotations back to Antigravity to move them forward. This is not a stream of proposals generated automatically by DSH.

**The scope of local-first needs stating up front**: Local assets such as the desktop workbench, COW workspaces, rules, and the knowledge base stay on your machine. Model inference, DSH host services, and optional external review and execution engines such as the Decisions API, Grok proposals, and OpenCode/Herdr access external services as configured, usually requiring your own network, accounts, keys, or corresponding environment. The desktop workbench and COW filesystem are the native Windows parts; the DSH bundle is a Node.js/JS adapter layer. Automatic governance flows on the Antigravity side, such as turn-level Hooks and nightly curation, are not inherited by DSH by default; see the boundaries above.

<details>
<summary>Show all 13 interface screenshots (UI is in Chinese; figures shown are demo data)</summary>

> Real interface screenshots shipped with the repository. Click an image to view the full-resolution original. The values shown are for interface illustration only and are not measured performance or benefit data.

[![Repository map](assets/screenshots/repo-map.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/repo-map.webp?raw=true)

<sub>**Repository map**: Multi-repo roles, Git readiness, and document counts at a glance</sub>

[![Rules and standards](assets/screenshots/rules.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/rules.webp?raw=true)

<sub>**Rules and standards**: Rules, governance documents, semantic verdicts, and Lint checks managed in one place, with the rule byte budget visible at a glance</sub>

[![Final review records](assets/screenshots/reviews.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/reviews.webp?raw=true)

<sub>**Final review records**: Browse archived deep final-review reports, filtered by passed, blocked, or awaiting a human decision</sub>

[![Context drift](assets/screenshots/drift.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/drift.webp?raw=true)

<sub>**Context drift**: Summarizes rule/document conflicts and outdated excerpts reported by MCP sentinels, so you can check them in one place and return to Antigravity to fix them</sub>

[![Observability](assets/screenshots/observability.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/observability.webp?raw=true)

<sub>**Observability**: Gate and verdict event trends, Decisions API confidence distribution, token load, and proposal adoption</sub>

[![Daily proposals](assets/screenshots/proposals.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/proposals.webp?raw=true)

<sub>**Daily proposals**: Collects improvement suggestions from Grok's daily engineering retrospectives, tracks them in four states, and takes them back to Antigravity to move forward</sub>

[![Knowledge brain](assets/screenshots/brain.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/brain.webp?raw=true)

<sub>**Knowledge brain**: Entries, a raw-material inbox, backlinks, and broken-link and orphan-page hints for the local LLM Wiki</sub>

[![Code review](assets/screenshots/code-review.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/code-review.webp?raw=true)

<sub>**Code review**: Review local Git diffs file by file, add line-level comments, and assemble them into Markdown review feedback to copy back to AI</sub>

[![Virtual mirror mappings](assets/screenshots/workspaces.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/workspaces.webp?raw=true)

<sub>**Virtual mirror mappings**: View copy-on-write and BindFlt passthrough workspaces, source-to-workspace mappings, diff overhead, and a space-savings summary</sub>

[![Hosts maintenance](assets/screenshots/hosts.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/hosts.webp?raw=true)

<sub>**Hosts maintenance**: Edit the local Windows hosts file directly, save it, and refresh the DNS cache</sub>

[![Preferences](assets/screenshots/settings.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/settings.webp?raw=true)

<sub>**Preferences**: Taskbar speed bar, launch at login, sampling interval, and the red-band warning for remote/shared processes (visible only on the local machine)</sub>

[![Kernel and drivers](assets/screenshots/doctor.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/doctor.webp?raw=true)

<sub>**Kernel and drivers**: Check WinFsp and BindFlt service status, install or start kernel services with one click, and run an immediate health check</sub>

[![Model parameters](assets/screenshots/model.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/model.webp?raw=true)

<sub>**Model parameters**: Configure the Decisions API verdict model, confidence threshold, endpoint, request timeout, and API key environment variable</sub>

</details>

## Quick start for the workbench

> Using only the DSH swarm? You can skip this section. If you only want the desktop workbench, you do not need to install the DSH plugin first; copy-on-write workspaces do require WinFsp.

1. **Clone and start**:
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   .\start.bat
   ```
   `start.bat` starts `target\release\a8-devtools.exe` directly when that file already exists. Otherwise it first runs `cargo build --release --workspace` and then starts the app. The first run therefore needs a local Rust/Cargo toolchain, and how long it takes depends on your machine and dependency cache.
2. **Install and check the kernel driver**: First use of COW workspaces requires WinFsp to be installed and running, and the repository bundles the installer. Open **Settings → Kernel & Drivers** ("设置 → 内核与驱动") to install or start the kernel service with one click and run an immediate health check. To install manually, run `scripts\install_driver.bat` as administrator (it installs `scripts\winfsp-2.1.25156.msi`), then confirm the `winfsp` service is running.
3. **Register repositories**: Open **Repository map** ("仓库地图"), register project paths, roles, and dependencies, and you are ready to go. Repositories not managed by Git show `无 Git` ("No Git"); Diff review and `/a8-commit` are unavailable for them.
4. **Edit code in an isolated workspace**: In **Virtual mirror mappings** ("虚拟镜像映射"), create a new workspace for a source repository. Everyday edits go through CoW isolation; choose a passthrough mapping when you need BindFlt passthrough. If changes go wrong, delete the workspace; in COW mode the source repository stays unchanged.

> **Note on WinFsp and Mount Manager**: For `canonicalize` / `realpath` to work properly inside a COW workspace mount point (Rust, Node, Go, Java, and DSH file tools all use them), Windows' Mount Manager registration is required. Without it, a workspace may be readable and writable while real-path normalization fails with `ERROR_UNRECOGNIZED_VOLUME`. The fix is to run `cowfs service-setup` once as administrator, which writes WinFsp's `MountUseMountmgrFromFSD` switch. `cowfs link` checks this up front and prompts you; it does not silently fall back to a junction mount.

<details>
<summary>Manage COW workspaces from the CLI only</summary>

```powershell
cowfs service-setup
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

- `service-setup` requires administrator rights and writes the one-time Mount Manager registration switch described above.
- `doctor` checks the driver and readiness; `link` creates a workspace; `status` shows its state; `unlink` removes the mapping.
- If `cowfs` is not on `PATH`, use `target\release\cowfs.exe` or `cargo run -p cowfs --` instead.

</details>

## Go deeper

- [Project glossary](docs/glossary.md): Start by aligning on concepts such as CowFS, Swarm mode, Goal, and the scheduler patrol
- [Verification map](docs/verify.md): Which real tests and on-machine criteria each change must run
- [Platform and storage](docs/evergreen/platform-and-storage.md): Copy-on-write workspaces, diff storage, BindFlt, and Mount Manager invariants
- [Desktop and network speed](docs/evergreen/desktop-tray-and-settings.md): Speed bar, screenshots, process red band, and diagnostic logs
- [Dashboards and workflows](docs/evergreen/dashboard-and-workflows.md): Dashboards from one source across three surfaces, plus code review, knowledge brain, proposals, and drift
- [Agent Mind governance](docs/evergreen/agent-mind-governance.md): Rules, skills, review gates, and nightly curation
- [AGENTS.md](AGENTS.md): Repository-level architecture map and development entry point
- [DSH integration details](plugins/a8-agent-mind/dsh/docs/DETAIL.md): The four integration rows, runtime configuration, and verification checklist, as extended reading for this page
- [Plugin overview](plugins/a8-agent-mind/readme.md): Antigravity entry point, scripts, and governance workflows

## Contributing and license

This project is open source under the [MIT License](LICENSE). Issues and pull requests are welcome.

- Before making changes, read the architecture map and red lines in [AGENTS.md](AGENTS.md).
- After a change, follow the routes in [docs/verify.md](docs/verify.md) and run the matching real tests; do not substitute compile success for verification.
- Use `/a8-commit` before committing, and do not bypass sensitive-file or unrelated-change blocking or compile gates. In DSH it requires an explicit user trigger and depends on a locally configured toolchain and external credentials when needed.
