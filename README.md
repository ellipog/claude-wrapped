# Claude Wrapped

Your year with Claude, and any other AI tools you use, as a tap-through story of dithered, animated cards, a share card and a dashboard. It reads Claude Code, Codex, T3 Code, the claude.ai export and anything else you point it at, and runs entirely on your own machine.

<p>
  <img src="docs/screenshots/readme-tokens.gif" width="200" alt="Tokens card">
  <img src="docs/screenshots/readme-week.gif" width="200" alt="Week heatmap card">
  <img src="docs/screenshots/readme-model.gif" width="200" alt="Top model reveal">
  <img src="docs/screenshots/readme-night.gif" width="200" alt="Night owl card">
</p>

*Made from the sample data, with the app's own GIF export.*

## Set it up

Give your coding agent this repo's link and ask it to set Claude Wrapped up for you. [AGENTS.md](AGENTS.md) tells it how:
- where Claude data lives on each system
- how to reach other machines over SSH or with an export
- how to convert other tools' usage
- what to ask you

By hand:

```sh
curl -fsSL https://calxlang.com/install.sh | sh      # Calx; Windows: irm https://calxlang.com/install.ps1 | iex
git clone https://github.com/ellipog/claude-wrapped && cd claude-wrapped
calx run --release collector/wrapped.calx -- setup     # finds your data, writes wrapped.toml
calx run --release collector/wrapped.calx -- refresh   # reads it all, builds data/wrapped.json
calx run --release collector/wrapped.calx -- serve     # http://127.0.0.1:8787/
```

- **The pages:** `/` is your story, `/#/dashboard` the dashboard, and `/?sample` the made-up sample.
- **Every source and option:** [wrapped.example.toml](wrapped.example.toml).

## What it reads

| Source | Gives |
| --- | --- |
| Claude Code logs (CLI, IDE extensions, Claude Desktop's Code tab, Agent SDK), on any number of machines | Every request: model, effort, tokens, project, session, app, tool calls, files edited |
| Codex CLI logs | Every request: model, effort, tokens, project, app |
| T3 Code | Threads, turns and how they ended, subagents, file changes; requests from logs Claude Code has since deleted |
| claude.ai export | Chats and messages, with estimated tokens |
| `requests.jsonl` | Anything else, any vendor: ChatGPT and Gemini exports, Cline, opencode, Aider, Cursor, the Anthropic and OpenAI consoles, OpenRouter, Bedrock, LiteLLM, local models |
| CLIProxyAPI usage | Latency, failures, rate-limit windows and resets per account |
| GitHub (`gh`) | Commits, lines changed and pull requests, linked to the work |

## What it shows

24 cards, in order:
1. Total tokens
2. Requests and active days
3. Top model, with a guess first
4. Effort
5. Hour × weekday heatmap
6. Night-owl score
7. Busiest day
8. Longest streak
9. Top projects
10. Tools
11. Files touched most
12. Records
13. Fun comparisons
14. Cache hit rate
15. Estimated API value against your plan
16. Speed
17. Rate-limit close calls
18. GitHub
19. Month by month
20. Milestones
21. A personality type out of 16
22. The share card
23. The dashboard

A card whose data you don't have is left out.

Under the card there is a row to save it as a picture (PNG, 1080 × 1920), a GIF or a video with the story's sound. More opens a sheet to pick any set of cards and save them as separate files in a zip, or as one GIF or video of the cards in order. On a phone the files go to the share sheet. The dashboard's panels save as pictures too.

## How it works

- `collector/` is the importer and server, in [Calx](https://calxlang.com).
- Each source is read into `data/store.sqlite`. Requests are matched across sources so each counts once. `build` writes `data/wrapped.json`, in the shape [docs/data-contract.md](docs/data-contract.md) describes.
- `web/` is the front end: static files, no build step. [web/DESIGN.md](web/DESIGN.md) describes the visual system.

## Privacy

- Nothing leaves your machine. No prompt text is stored, only counts, times, models, project names and thread titles.
- `wrapped.toml`, `data/` and exports are git-ignored.
- Work usage can be counted without being named (`work` in the config).
- `.githooks/pre-push` runs `tools/privacy-scan.calx` to catch data files, emails, keys and real thread titles before a push: `git config core.hooksPath .githooks`.

## License

MIT, see [LICENSE](LICENSE). The fonts are Jersey 10 and Departure Mono, under the SIL Open Font License (`web/fonts/`).
