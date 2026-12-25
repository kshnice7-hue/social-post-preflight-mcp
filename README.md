# Social Post Preflight MCP

Audit a social post **before** you post it, and learn from your own past
performance — inside your AI agent. No scraping, no platform API keys,
zero dependencies. It only works on drafts and metrics you provide.

| Tool | What it does |
|---|---|
| `audit_post` | Scores a draft 0–100: hook in first line, call to action, hashtags, alt text, platform character limits (Instagram, TikTok, X, Threads, LinkedIn, YouTube, Facebook) |
| `analyze_performance` | From your own post metrics: best posting hours, formats, platforms, hashtags, and outlier posts by engagement rate |
| `triage_comments` | Sorts pasted comments into complaint / lead / question / praise / spam with a reply priority order |
| `engagement_rate` | Engagement rate by followers and by views |
| `hashtag_audit` | Duplicates, generic tags, count vs platform sweet spot |
| `repurpose_plan` | Per-platform limits, opening line, and checklist for reposting one piece of content everywhere |

```
draft ──▶ audit_post ──▶ score + fix list ──▶ post
past metrics ──▶ analyze_performance ──▶ best hour / format / hashtags
comments ──▶ triage_comments ──▶ complaint → lead → question → praise
```

## Install

Claude Code plugin:

```
/plugin marketplace add kshnice7-hue/social-post-preflight-mcp
/plugin install social-post-preflight@social-post-preflight-marketplace
```

npm (once published):

```
claude mcp add social-post-preflight -- npx -y social-post-preflight-mcp
```

CLI gate (exit 1 below score 70):

```
social-post-preflight audit draft.txt --platform instagram
```

## Honest scope

Scores are heuristics on your draft and your own supplied metrics. This tool
does not scrape platforms, does not need your account, and does not predict
reach or virality. Publishing, scheduling, and account analytics still belong
to official platform APIs and tools like Buffer or Metricool — this is the
preflight check you run before handing a post to them.

MIT license.
