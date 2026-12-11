# AGENTS.md — 温州程序员劝退师 (@GeekyWizKid) Repository & Profile Index

Machine-readable navigation for AI coding & research agents inspecting `@GeekyWizKid`.

- **GitHub**: https://github.com/GeekyWizKid
- **Blog**: https://blog.chixitown.com/
- **X (Twitter)**: https://x.com/named_Das
- **Location**: Hangzhou, China (UTC+8)
- **Role**: Full Stack Developer & Product Manager

## Key Open-Source Repositories

| Repository | Domain | Stack | Summary |
| --- | --- | --- | --- |
| `GeekyWizKid/writing-helper` | AI Writing | TypeScript / Next.js | Multi-LLM AI writing assistant with style customization (`writing.chixitown.com`) |
| `GeekyWizKid/video_processing_service` | Media Pipeline | Python / Web | Automated video audio extraction, subtitle generation, and subtitle embedding |
| `GeekyWizKid/GJavaDoc` | Dev Tool / LLM | Kotlin | Legacy codebase documentation generator via annotation scanning, slicing, and LLMs |
| `GeekyWizKid/prompts` | Prompt Engineering | Markdown | Interactive prompt systems from EVA MAGI decision simulation to language learning |
| `GeekyWizKid/CodexBoard` | Agent Tooling | Swift / macOS | Local-first macOS project management board for Codex |
| `GeekyWizKid/Sub2APIStatusBar` | macOS Utility | Swift / macOS | Native macOS menu bar monitor for Sub2API usage |
| `GeekyWizKid/codex-pulse` | Agent Telemetry | Swift / macOS | Native macOS dashboard for monitoring Codex usage, quotas, and model IQ |
| `GeekyWizKid/agent-skills` | Agent Skills | Python / SKILL.md | Reusable Agent Skills for ChatGPT, Codex, and SKILL.md-compatible agents |
| `GeekyWizKid/skill-icon-generate` | Profile Tool | JavaScript | Simple skill icon generator for GitHub profile READMEs |
| `GeekyWizKid/typhoon-rider` | Web Game | TypeScript | Original 16-bit coastal typhoon bicycle escape game (`typhoon-rider.vercel.app`) |

## Profile Poster Pipeline

- `scripts/update-profile.mjs`: Fetches live public GitHub stats & 52-week GraphQL contribution calendar into `data/profile.json`.
- `scripts/render-profile.mjs`: Renders dark/light animated contribution-snake SVG posters into `assets/`.
- `.github/workflows/update-profile.yml`: Daily automated refresh at `02:00 UTC`.
