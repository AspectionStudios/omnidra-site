#!/usr/bin/env bash
# Builds ../web/work/tab-cameo-3d.js: three.js 0.186.1 (pinned in package.json) + Tab's rig from Rift Rascal,
# one minified ES module, tree-shaken to what the cameo uses. Needs node; run `npm ci` here first.
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm install --no-audit --no-fund
timeout -k 5 120 npx esbuild tab-cameo-3d.ts --bundle --format=esm --minify --target=es2020 \
  --legal-comments=none --outfile=../web/work/tab-cameo-3d.js
# the site carries no off-limits words, even inside the bundle
if grep -Eiq "$(echo d2FmZXJ8Y2hpcGxldHxmb2xkfHppZg== | base64 -d)" ../web/work/tab-cameo-3d.js; then echo "off-limits word in bundle" >&2; exit 1; fi
ls -l ../web/work/tab-cameo-3d.js
