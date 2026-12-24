---
runs: 1
max_turns: 150
timeout_seconds: 3600
tags: [agents]
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

We are two people, and Claude Code writes our weekly brief at night. Everything it runs on is in this folder, start with AGENTS.md. Draw us which agent does which job today, saved as today.flow, and tell me here where nobody checks the result.

Input files: AGENTS.md, sources.txt, log/weeks.md, agents/
