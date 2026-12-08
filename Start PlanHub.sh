#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "PlanHub needs Node.js 20 or newer. Download it from https://nodejs.org/" >&2
  exit 1
fi

exec node scripts/launch.mjs "$@"
