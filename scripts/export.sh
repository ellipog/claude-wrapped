#!/usr/bin/env bash
# Packs this machine's Claude Code logs and T3 history for Claude Wrapped (macOS or Linux).
# It only reads:
# T3's database is copied with SQLite's backup, so T3 can stay open.
#
#   bash export.sh               -> ~/claude-export-<host>.tar.gz
#
# Then copy the file to the machine that runs Claude Wrapped and run, from its folder:
#   calx run --release collector/wrapped.calx -- import ~/claude-export-<host>.tar.gz <machine>
set -eu

host="$(scutil --get LocalHostName 2>/dev/null || hostname -s)"
out="$HOME/claude-export-$host.tar.gz"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT

mkdir -p "$work/t3"
if [ -d "$HOME/.claude/projects" ]; then
  cp -R "$HOME/.claude/projects" "$work/claude-projects"
fi
db="$HOME/.t3/userdata/statev2.sqlite"
if [ -f "$db" ]; then
  sqlite3 "file:$db?mode=ro" ".backup '$work/t3/statev2.sqlite'"
fi
for f in "$HOME"/.t3/userdata/usage-scan-cache-v*.json "$HOME/.t3/userdata/usage-model-rates.json"; do
  [ -f "$f" ] && cp "$f" "$work/t3/"
done

tar -C "$work" -czf "$out" .
echo "wrote $out ($(du -h "$out" | cut -f1))"
