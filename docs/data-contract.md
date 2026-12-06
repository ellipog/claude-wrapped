# wrapped.json

The importer writes `data/wrapped.json`, and the front end reads only this file. `sample/wrapped.sample.json` has the same shape with made-up numbers, so the UI can be built and screenshotted without real data. The page loads `/api/wrapped.json`, or the sample when the URL has `?sample`.

Rules:

- Times are ISO 8601 strings in Europe/Oslo, dates are `YYYY-MM-DD`.
- Token counts are integers. Money is US dollars as a float.
- Every list is sorted most first, unless it's a time series (oldest first).
- A field the data can't fill is `null` or an empty list, never left out. The UI hides a card whose data is missing.
- No prompt text, no emails, no secrets. Usage from his job shows as one project named `Work` with counts only.

## Top level

| Key | What it holds |
| --- | --- |
| `meta` | When it was built, the period covered, each source and how much matched |
| `totals` | Headline counts |
| `cost` | Estimated API cost at list prices |
| `models` | Per model, most requests first |
| `effort` | Requests per reasoning effort |
| `time` | Hour × weekday heatmap, hours, weekdays, daily series, streaks, night owl |
| `records` | Superlatives: busiest day, longest thread, biggest request, longest session and so on |
| `cache` | Cache hit rate and what it saved |
| `speed` | Latency and time to first token |
| `failures` | Failed requests by status |
| `limits` | Rate-limit near misses, resets claimed |
| `projects` | Per project |
| `apps` | Per app (T3 Code, Claude Code CLI, Claude Desktop, SDK, bots) |
| `machines` | Per machine |
| `tools` | Tool calls by tool |
| `files` | Files touched most |
| `threads` | Thread counts, outcomes, subagents |
| `github` | Commits, PRs, lines, repos, streaks, commits per thread |
| `months` | Month by month story |
| `firsts` | Firsts, oldest first |
| `comparisons` | Fun comparisons |
| `personality` | The Claude personality type |
| `share` | The values the share card shows |

## Fields

```jsonc
{
  "meta": {
    "generated_at": "2026-12-06T09:00:00+01:00",
    "year": 2026,
    "tz": "Europe/Oslo",
    "from": "2026-10-21", "to": "2026-12-06",
    "days": 47,
    "synthetic": false,
    "sources": [ { "id": "proxy", "label": "CLIProxyAPI events", "rows": 370802, "from": "2026-11-11", "to": "2026-12-06", "status": "ok", "note": "" } ],
    "matching": {
      "proxy_events": 370802, "matched": 300000, "matched_pct": 80.9,
      "by_source": [ { "source": "cc:windows", "records": 1, "matched": 1 } ],
      "unattributed_requests": 1000
    }
  },
  "totals": {
    "requests": 0, "input": 0, "output": 0, "reasoning": 0, "cache_read": 0, "cache_write": 0,
    "tokens": 0,                  // input + output + cache_read + cache_write
    "active_days": 0, "threads": 0, "sessions": 0, "projects": 0, "tool_calls": 0,
    "failures": 0, "active_hours": 0.0, "user_turns": 0, "subagents": 0
  },
  "cost": {
    "total_usd": 0.0,
    "by_model": [ { "model": "claude-opus-5-5", "usd": 0.0 } ],
    "by_kind": { "input": 0.0, "output": 0.0, "cache_read": 0.0, "cache_write": 0.0 },
    "per_day_usd": 0.0,
    "most_expensive_day": { "date": "2026-11-20", "usd": 0.0 },
    "plan_usd": 0.0,              // what the subscriptions cost over the period, null if unknown
    "value_multiple": 0.0         // total_usd / plan_usd
  },
  "models": [ { "model": "claude-opus-5-5", "label": "Opus 5.5", "family": "opus", "requests": 0, "tokens": 0, "output": 0, "share": 0.0, "usd": 0.0, "first": "2026-10-21T22:05:00+02:00" } ],
  "effort": [ { "effort": "high", "requests": 0, "share": 0.0 } ],
  "time": {
    "heatmap": [[0]],             // 7 rows (Mon..Sun) × 24 columns (00..23), requests
    "hours": [0],                 // 24, requests
    "weekdays": [0],              // 7, Mon..Sun, requests
    "daily": [ { "date": "2026-10-21", "requests": 0, "tokens": 0, "usd": 0.0, "threads": 0, "commits": 0 } ],
    "peak_hour": 23, "peak_weekday": 2,
    "streak": { "days": 0, "from": "", "to": "" },
    "current_streak": { "days": 0, "from": "", "to": "" },
    "night_owl": { "score": 0, "late_share": 0.0, "latest": "03:47", "label": "Night owl" },
    "early_bird": { "earliest": "06:12" }
  },
  "records": {
    "busiest_day": { "date": "", "requests": 0, "tokens": 0, "usd": 0.0, "top_project": "" },
    "longest_thread": { "title": "", "project": "", "turns": 0, "messages": 0, "hours": 0.0, "tokens": 0 },
    "most_expensive_thread": { "title": "", "project": "", "usd": 0.0 },
    "biggest_request": { "at": "", "model": "", "context": 0, "output": 0, "project": "" },
    "longest_output": { "at": "", "model": "", "output": 0 },
    "longest_turn": { "title": "", "minutes": 0.0 },
    "most_tools_in_turn": { "title": "", "calls": 0 },
    "busiest_hour": { "at": "2026-11-20T23:00", "requests": 0 }
  },
  "cache": { "hit_rate": 0.0, "read": 0, "write": 0, "saved_usd": 0.0 },
  "speed": { "latency_p50_ms": 0, "latency_p90_ms": 0, "ttft_p50_ms": 0, "ttft_p90_ms": 0, "slowest_ms": 0, "tokens_per_sec_p50": 0.0, "by_model": [ { "model": "", "ttft_p50_ms": 0, "latency_p50_ms": 0 } ] },
  "failures": { "count": 0, "rate": 0.0, "by_status": [ { "status": 429, "count": 0 } ], "worst_day": { "date": "", "count": 0 } },
  "limits": { "near_misses": 0, "max_utilization": 0.0, "windows_maxed": 0, "resets_claimed": 0, "resets_available": 0, "accounts": 0, "closest_call": { "at": "", "window": "7d", "utilization": 0.0 } },
  "projects": [ { "name": "my-app", "requests": 0, "tokens": 0, "usd": 0.0, "threads": 0, "share": 0.0, "first": "", "last": "", "top_model": "", "commits": 0 } ],
  "apps": [ { "app": "T3 Code", "requests": 0, "share": 0.0 } ],
  "machines": [ { "machine": "windows", "label": "Windows desktop", "requests": 0, "share": 0.0 } ],
  "tools": [ { "name": "Bash", "calls": 0, "share": 0.0 } ],
  "files": [ { "path": "my-app/src/server.ts", "edits": 0 } ],
  "threads": { "count": 0, "completed": 0, "interrupted": 0, "failed": 0, "avg_turns": 0.0, "subagents": 0, "delegated": 0, "by_project": [ { "project": "", "threads": 0 } ] },
  "github": {
    "commits": 0, "prs_opened": 0, "prs_merged": 0, "lines_added": 0, "lines_deleted": 0, "repos_touched": 0,
    "repos": [ { "repo": "me/my-app", "commits": 0, "added": 0, "deleted": 0 } ],
    "streak": { "days": 0, "from": "", "to": "" },
    "commits_per_thread": 0.0, "threads_with_commits": 0,
    "busiest_day": { "date": "", "commits": 0 },
    "first_commit": { "at": "", "repo": "", "subject": "" }
  },
  "months": [ { "month": "2026-11", "label": "November", "requests": 0, "tokens": 0, "usd": 0.0, "threads": 0, "commits": 0, "top_project": "", "top_model": "", "active_days": 0 } ],
  "firsts": [ { "what": "First thread", "at": "", "detail": "" } ],
  "comparisons": [ { "id": "books", "value": 0.0, "unit": "novels", "text": "" } ],
  "personality": {
    "code": "NBSA",
    "name": "The Night Shift Architect",
    "blurb": "",
    "traits": [ { "id": "night", "label": "Night owl", "score": 0.0, "pole": ["Day", "Night"] } ]
  },
  "share": { "top_model": "", "top_project": "", "tokens": 0, "usd": 0.0, "streak": 0, "personality": "", "peak_hour": 0, "top_tool": "", "commits": 0 }
}
```

### Personality

Four traits, each scored 0 to 1, give a four-letter code (one letter per pole):

| Trait | Poles | Score from |
| --- | --- | --- |
| `night` | Day (D) / Night (N) | share of requests 22:00–05:00 |
| `depth` | Quick (Q) / Deep (P) | median turns per thread and share of high/xhigh/max effort |
| `build` | Talk (T) / Build (B) | tool calls per turn, file edits, commits per thread |
| `fleet` | Solo (S) / Fleet (F) | subagents and parallel threads |

The 16 codes each have a name and a blurb (see `collector/personality.calx`).
