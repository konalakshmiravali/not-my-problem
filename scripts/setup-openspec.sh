#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$PROJECT_DIR"

if ! command -v openspec >/dev/null 2>&1; then
  npm install -g @fission-ai/openspec@latest
fi

# Non-interactive init for Claude Code only; skips prompts
if [ ! -d ".claude/skills" ]; then
  openspec init --tools claude
fi

if [ -f "concept_brief.md" ]; then
  echo "Found concept_brief.md — ready for /openspec-propose"
else
  echo "Warning: concept_brief.md not found in ${PROJECT_DIR}"
fi
