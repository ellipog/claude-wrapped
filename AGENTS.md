# Setting up Claude Wrapped (for agents)

Someone linked you this repo and asked you to set it up. The goal is their AI usage for the year, from every place it lives, shown as the story and dashboard on `http://127.0.0.1:8787/`. Everything runs on their machine. Follow these steps in order, and ask the person only what you can't find out yourself.

Claude is the name and the main focus, but nothing is limited to it. Any tool, any vendor and any model count, if the person wants them in:
- Claude Code
- Codex
- T3 Code
- claude.ai
- ChatGPT
- Gemini
- Cursor
- Cline
- opencode
- Aider
- API keys at any provider
- local models

Native readers cover the common ones. Everything else gets converted to one simple file (`requests.jsonl`), which you write the converter for. Ask the person whether they want only Claude or everything; the default is whatever sources they agree to.

## Rules

- **Their data stays on their machine.** Don't upload logs, exports, `wrapped.toml`, `data/` or screenshots of their real numbers anywhere: not to a gist, a paste site, an issue, or another service. Don't put their stats in a commit.
- **Read, never write, their data.** Session logs, databases and exports are only read. Mount other disks read-only. On remote machines, run only the read commands `pull` uses.
- `wrapped.toml`, `data/` and `exports/` are git-ignored. Keep it that way.
- Ask before anything that needs sudo, a password, or a login (mounting a disk, `gh auth login`, adding an SSH key).
- **Work data:** if a source belongs to an employer or client, mark it `work = true` or add a work word, so only counts show. Mention that their employer's policy may not allow processing work logs at all, and leave such a source out if they say so.

## 1. Install Calx

The collector is written in [Calx](https://calxlang.com). Check with `calx --version`. If it's missing:

| System | Command |
| --- | --- |
| Linux, macOS (Apple Silicon) | `curl -fsSL https://calxlang.com/install.sh \| sh` |
| Windows (PowerShell) | `irm https://calxlang.com/install.ps1 \| iex` |

Then open a new terminal so `~/.calx/bin` is on PATH. On an Intel Mac, build from source ([install guide](https://calxlang.com/guide/install/)). `calx doctor` diagnoses a broken install. The first build that uses SQLite takes about 12 seconds; later runs start at once.

Optional:
- `gh`, signed in (`gh auth status`), for the GitHub card.
- `ssh` with key login, for remote machines.
- `bsdtar` or `unzip`, for `import`.
- `ffmpeg`, so saved videos come out as H.264 with AAC sound, which X and iPhones play with sound. Browsers on Linux can only make Opus sound, which X mutes.

## 2. Find the data and write the config

From the repo root:

```sh
calx run --release collector/wrapped.calx -- setup
```

It prints what it found and writes `wrapped.toml`. It looks for:
- Claude Code logs and extra profiles (`~/.claude*/projects`, `$CLAUDE_CONFIG_DIR`)
- Codex CLI logs (`~/.codex/sessions`)
- T3 Code
- a claude.ai export in `~/Downloads`
- a Windows disk mounted under `/run/media`, `/media` or `/mnt`, and WSL's `/mnt/c`
- `gh`
- the time zone

Then read `wrapped.toml` and finish it with the person. `wrapped.example.toml` has every option. Ask them:

1. **Only Claude, or everything?**
   - Which AI tools did they use this year? That means coding agents, editors, chat apps, APIs and local models.
   - Do they want them all in one Wrapped, or Claude only?
   - Add the ones they want from [Where the data lives](#where-the-data-lives).
2. **Other computers?** List every machine they've used them on this year (laptop, desktop, work machine, a server, the other OS on a dual boot, WSL). Add each through one of the setups below.
3. **Chat apps?** Most chat apps have a data export that comes by email, often within minutes, so ask them to request it now:
   - claude.ai: Settings → Privacy → Export data. Point a `claude-ai` source at the zip.
   - ChatGPT and others: convert the export (below).
4. **API usage outside the agents?** That covers the Anthropic Console, OpenAI's usage page, Cline or Roo, OpenRouter, Bedrock, Vertex and LiteLLM. Convert it to `requests.jsonl` (below).
5. **Work?** Ask for words that mark work (employer or client names) for `work = [...]`, and which sources are entirely work (`work = true`).
6. **Their plans:** `plan_usd_per_month`, for the value card: every AI subscription they pay for, added up. Ask what they pay rather than assuming a price list.
7. **GitHub:** extra organisations go in `[github] owners`.
8. **Prices for other vendors:** Claude models are priced from a built-in list. For anything else:
   - Download LiteLLM's table, `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json`, and set `prices` to its path.
   - Or put a `cost_usd` on each converted request.
   - Models with no price count as $0.

Don't guess `tz`: `setup` reads it from the system, but confirm it if the machine's clock zone isn't where they live.

## 3. Build it and open it

```sh
calx run --release collector/wrapped.calx -- refresh    # pull + extract + build
calx run --release collector/wrapped.calx -- status     # rows and dates per source
calx run --release collector/wrapped.calx -- serve      # http://127.0.0.1:8787/
```

`status` shows one line per source. `missing` means the path wasn't there, and `empty` means it was there with nothing in it. Fix those before handing over. Then give the person the link:
- `/` is their story.
- `/#/dashboard` is the dashboard.
- `/?sample` is made-up data, for looking at the design without spoilers.

Don't screenshot or summarise their real numbers in chat unless they ask: the story is meant to be a reveal.

**On a phone:** `serve --bind <address>` listens on another address, such as the machine's Tailscale IP or LAN IP, so a phone on the same network can open it. Only bind to networks they trust: there's no login.

## Where the data lives

Native kinds are read directly. **convert** means you write a small converter to `requests.jsonl` (see [Converting anything else](#converting-anything-else-to-requestsjsonl)). Paths change between versions, so check that the path exists, and look at one file before converting.

**Claude**

| What | Where | Kind |
| --- | --- | --- |
| Claude Code (CLI, VS Code and JetBrains extensions, Claude Desktop's Code tab, Agent SDK) | `~/.claude/projects/` on macOS and Linux, `%USERPROFILE%\.claude\projects\` on Windows, or `$CLAUDE_CONFIG_DIR/projects` | `claude-code` |
| Extra Claude Code profiles | `~/.claude-<name>/projects/` (whatever `CLAUDE_CONFIG_DIR` pointed at) | `claude-code`, one source each |
| claude.ai web, Claude desktop chats, Claude mobile | The account's data export (Settings → Privacy → Export data) | `claude-ai` |
| Anthropic API keys | Console → Usage → Export (CSV per day and model) | convert |
| Bedrock (Claude on AWS) | Model invocation logging to S3 or CloudWatch | convert |
| Vertex AI (Claude on Google Cloud) | Request-response logging, or the billing export to BigQuery | convert |

**Other agents and editors**

| What | Where | Kind |
| --- | --- | --- |
| T3 Code (any provider it drives) | `~/.t3/userdata/` (`statev2.sqlite`, `usage-scan-cache-v*.json`) | `t3` (Claude requests; use `codex` for its Codex runs) |
| OpenAI Codex CLI and the Codex IDE extension | `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` | `codex` |
| Cline, Roo Code, Kilo Code | VS Code globalStorage: `saoudrizwan.claude-dev`, `rooveterinaryinc.roo-cline` or `kilocode.kilo-code`, under `tasks/<id>/ui_messages.json` | convert |
| opencode | `~/.local/share/opencode/storage/` (message JSON with tokens, cost, model and provider) | convert |
| Gemini CLI | `~/.gemini/` (session and telemetry files; turn on telemetry to a local file for token counts) | convert |
| Aider | `--analytics-log <file>` writes JSONL with tokens and cost per message; `.aider.chat.history.md` has only text | convert |
| Continue | `~/.continue/dev_data/` (token usage JSONL) | convert |
| Cursor, Windsurf, GitHub Copilot | No local token logs. Use the account's usage export or dashboard CSV, where offered | convert |
| Zed, JetBrains AI, others | Whatever usage log or export they keep; otherwise leave them out | convert |

**Chat apps**

| What | Where | Kind |
| --- | --- | --- |
| ChatGPT | Settings → Data controls → Export data: `conversations.json`, a tree of messages per chat, with `create_time` and `model_slug` | convert (estimate tokens from text, as the claude.ai reader does) |
| Gemini apps | Google Takeout → "My Activity" → Gemini Apps (prompts and times only) | convert (estimate) |
| Grok, Le Chat, Perplexity, others | Their account data export, if they have one | convert (estimate) |

**APIs, gateways and local models**

| What | Where | Kind |
| --- | --- | --- |
| OpenAI API | platform.openai.com → Usage → Export, or the Usage API | convert |
| OpenRouter | openrouter.ai → Activity → Export (has cost per request) | convert |
| LiteLLM proxy | The `LiteLLM_SpendLogs` table (has cost) | convert |
| Helicone, Langfuse, Portkey and similar | Their request log export | convert |
| CLIProxyAPI with a usage collector | Its `events.jsonl` and `limits-history.jsonl` | `cliproxy` |
| Ollama, LM Studio, llama.cpp | Server logs, if kept (the prompt and eval token counts per request); cost 0 | convert |

VS Code's globalStorage is under `~/.config/Code/User/globalStorage/` on Linux, `~/Library/Application Support/Code/User/globalStorage/` on macOS, and `%APPDATA%\Code\User\globalStorage\` on Windows. Cursor, Windsurf and VSCodium use their own folder in place of `Code`.

**Old logs:** Claude Code deletes session logs after 30 days by default. Other tools have their own cleanup, so check before assuming a full year is there. Tell the person they can keep them longer with `"cleanupPeriodDays": 3650` in `~/.claude/settings.json`, so next year's Wrapped has the whole year. Claude Wrapped's own copies (in `data/raw` for remote machines) are never deleted. T3's usage cache keeps a record of each request after the log is gone, which is why a `t3` source recovers older months.

## Setups

Pick whichever fits each machine. Mix freely: each machine is a `machine` name in the sources.

**One computer.** `setup` covers it. Done.

**Several computers you can SSH into** (desktop, home server, VPS, a Raspberry Pi). Add a source with `ssh = "user@host"` and the path on that machine. `refresh` copies it each time. Logs Claude Code later deletes there stay in `data/raw/<machine>/`. Key login only: test with `ssh -o BatchMode=yes user@host true`.

**Computers you can't SSH into** (a laptop that's often off, a work machine, a Mac).
1. Copy `scripts/export.sh` (macOS or Linux) or `scripts/export-windows.ps1` there and run it.
2. Bring the archive back by any means (AirDrop, a USB stick, scp, a cloud drive).
3. Run `calx run --release collector/wrapped.calx -- import <archive> <machine>`. Imports are found by themselves on the next `refresh`.

**Dual boot.** Mount the other system's disk read-only and point sources at it:
- **Linux reading Windows:** `udisksctl mount -b /dev/<partition> -o ro`, or `sudo mount -o ro /dev/<partition> /mnt/windows`. Find the partition with `lsblk -f`; it's the big `ntfs` one. If Windows was hibernated or fast-started, read-only mounting still works.
- **Windows reading Linux:** export from the Linux side instead.
- **Two Macs, or a Mac with Boot Camp:** export from each side.

**WSL.**
- **Run inside WSL:** Windows' logs are at `/mnt/c/Users/<you>/.claude/projects`.
- **Run on Windows:** WSL's logs are at `\\wsl$\<distro>\home\<you>\.claude\projects`.

Add both as sources with different `machine` names.

**Dev containers, Codespaces, remote development.** Claude Code writes its logs where it runs: inside the container or on the remote host.
- **Containers:** mount `~/.claude` from the host so logs survive the container, or `docker cp <container>:/root/.claude/projects <dir>` and add `<dir>` as a source.
- **Remote hosts:** use an SSH source.
- **Codespaces:** export from inside before it's deleted.

**CI** (Claude Code in GitHub Actions and the like). Runners are thrown away, so their logs are gone. Count CI usage from the API side instead (Console export → `requests`).

**Several accounts or vendors.** Logs rarely say which account ran them, so one source can hold several accounts. That's fine. `plan_usd_per_month` is the sum of every plan.

**Only chat apps, no coding tools.**
1. Use a `claude-ai` source for the claude.ai export, and convert other chat exports (ChatGPT, Gemini). Turn GitHub off if they don't code.
2. Tokens are estimated from the text (4 characters a token), and the source's note says so.
3. Cards that need coding data (tools, files, GitHub) leave themselves out.

## Converting anything else to requests.jsonl

One JSON object per line, one line per request (one model call). Only `ts` and `model` are required:

```json
{"ts": "2026-11-02T10:00:00Z", "model": "claude-opus-5-5", "input": 1200, "output": 340, "cache_read": 50000, "cache_write": 0, "reasoning": 0, "project": "my-app", "app": "Cline", "session": "task-17", "effort": "high", "latency_ms": 5400, "failed": false, "cost_usd": 0.0}
```

| Field | Means |
| --- | --- |
| `ts` | When it happened: ISO 8601, or unix milliseconds |
| `model` | The model's own id, as the provider names it (`claude-opus-5-5`, `gpt-6`, `gemini-3-pro`). Ids that start with `claude-` get Claude's names and prices; others are shown as they are |
| `input` | Prompt tokens that weren't served from a cache. Providers that count cached tokens inside the prompt (OpenAI, Gemini) need them subtracted |
| `cache_read`, `cache_write` | Prompt-cache tokens read and written |
| `output`, `reasoning` | Tokens generated; `reasoning` is the part of `output` spent thinking |
| `project` | Groups requests on the projects card: the repo or folder name. Leave it out if there's none |
| `app` | The tool, for the apps card: `Cline`, `ChatGPT`, `Cursor`. Defaults to the source's label |
| `session` | A conversation or task id, so requests group into sessions |
| `cost_usd` | What the request cost, when the source says (OpenRouter, LiteLLM, opencode, Aider). It wins over the price table |
| `effort`, `latency_ms`, `failed` | When known |

Write a small converter in whatever the person's machine has, run it, and add a `requests` source pointing at its output. Rerun the converter before each `refresh` if the data keeps growing. Calx (`calx run convert.calx`) reads JSON, CSV and SQLite out of the box: [Coming from Python](https://calxlang.com/guide/from-python/). The data below is a guide only, so check the real files first:

- **Anthropic Console or OpenAI usage CSV.** These give daily totals per model, not single requests. Write one line per row, with `ts` at noon that day. The request count then reads low; tell the person.
- **Cline, Roo, Kilo.** In each `ui_messages.json`, entries with `"say": "api_req_started"` hold a JSON `text` field with `tokensIn`, `tokensOut`, `cacheReads`, `cacheWrites` and `cost`. Use the entry's `ts` (unix ms). The task folder is the session.
- **opencode.** Each assistant message's JSON has `modelID`, `providerID`, `time.created`, `tokens` (`input`, `output`, `reasoning`, `cache.read`, `cache.write`) and `cost`. The session folder is the session.
- **Aider.** Run it with `--analytics-log aider.jsonl`. Each `message_send` event has the model, `prompt_tokens`, `completion_tokens` and `cost`.
- **Gemini CLI.** With telemetry sent to a local file (`telemetry.target = "local"`, `outfile`), each API response event has `input_token_count`, `output_token_count`, `cached_content_token_count`, `thoughts_token_count` and the model.
- **ChatGPT export.** `conversations.json` is a list of chats, each with a `mapping` of messages. Each assistant message is one request: `output` is its text length ÷ 4, and `input` is the chat's text before it ÷ 4. Use `model_slug` from the message's metadata and `create_time` (unix seconds, so multiply by 1000), and set `app` to `ChatGPT`. Say the tokens are estimates.
- **OpenRouter.** Map the export's columns: created time, model, prompt, completion and cached tokens, and cost. Keep every model, or only `anthropic/` ones if they want Claude only, and drop the `vendor/` prefix from the model id.
- **Bedrock invocation logs.** Each record has `timestamp`, `modelId`, `input.inputTokenCount` and `output.outputTokenCount`.
- **LiteLLM.** Query `LiteLLM_SpendLogs` for `startTime`, `model`, `prompt_tokens`, `completion_tokens` and `spend`.
- **Local models.** Ollama's API responses carry `prompt_eval_count` and `eval_count`. If the person logs them, write those as `input` and `output`, with `cost_usd` 0.

## Customising

- **Renames:** `data/overrides.json` renames thread titles and projects in the output, then `build`: `{"titles": {"old": "new"}, "projects": {"old": "new"}}`.
- **Umbrella folders:** a folder that holds several repos is split into those repos automatically, by the files each session touched, when the repos are on GitHub.
- **The front end:** static files in `web/`, no build step. `web/DESIGN.md` describes the design system, `web/copy.js` holds every line of story copy and the 16 personality types, and `docs/data-contract.md` is the JSON the page reads.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `no wrapped.toml` | Run `setup`, or copy `wrapped.example.toml` |
| A source is `missing` | The path is wrong, the disk isn't mounted, or (for SSH sources) `pull` couldn't copy it. Run `pull` and read its lines |
| A source is `empty` | The folder exists with no logs: Claude Code may have cleaned them up (30 days), or it's the wrong profile |
| Projects named `other` or after a home folder | Claude Code was run outside a project folder. Rename with `data/overrides.json`, or ignore |
| Nothing on the GitHub card | `gh auth status`; add organisations to `[github] owners` |
| `calx` build errors | `calx doctor`, then `calx update` |
| The page shows "Sample data" | `data/wrapped.json` is missing: run `refresh` |
