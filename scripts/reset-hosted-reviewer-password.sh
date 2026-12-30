#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
if [[ ! -t 0 ]]; then
  printf '%s\n' 'Run this script from an interactive hosting terminal.' >&2
  exit 1
fi
IFS= read -rs -p 'New BuildLab reviewer password: ' password
printf '\n'
IFS= read -rs -p 'Confirm new password: ' confirmation
printf '\n'
if [[ "$password" != "$confirmation" ]]; then
  printf '%s\n' 'Passwords do not match.' >&2
  exit 1
fi
printf '%s' "$password" | node scripts/reset-reviewer-password.js --hosted
