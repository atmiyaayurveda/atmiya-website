#!/bin/bash
# Installs Canvas UI's vanilla Clouds and Bend into your project with Canvas UI's own install line, then builds each to an
# ES module a plain page can import: <dir>/clouds.js and <dir>/bend.js, with Canvas UI's LICENSE.md beside them.
#
#   bash install-canvas-ui.sh [dir] [items...]      # default: vendor/canvas-ui, clouds-vanilla bend-vanilla
#
# Canvas UI (canvasui.dev, by David Haz) is MIT + Commons Clause: free to use in your own site, app or product,
# commercial too; never sell or redistribute the components themselves. That is why this skill ships none of its code
# and you install it from Canvas UI. Needs Node 20+ (npx). In a React app, use its own line instead:
#   npx shadcn@latest add @canvas-ui/clouds-react
set -euo pipefail
DIR="${1:-vendor/canvas-ui}"
shift || true
ITEMS="${*:-clouds-vanilla bend-vanilla}"
mkdir -p "$DIR"
cd "$DIR"
[ -f package.json ] || printf '{ "name": "canvas-ui-vendor", "private": true, "type": "module" }\n' > package.json
[ -f tsconfig.json ] || printf '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "bundler", "strict": false, "baseUrl": ".", "paths": { "@/*": ["./*"] } } }\n' > tsconfig.json
[ -f globals.css ] || : > globals.css
[ -f components.json ] || cat > components.json <<'JSON'
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "globals.css", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@canvas-ui": "https://canvasui.dev/r/{name}.json" }
}
JSON
for item in $ITEMS; do
  npx --yes shadcn@latest add "@canvas-ui/$item" --yes --overwrite
done
# Canvas UI's licence keeps its copyright notice with every copy: its LICENSE.md goes beside the built files, and each
# built file opens with a line pointing to it
curl -fsSL https://raw.githubusercontent.com/DavidHDev/canvas-ui/main/LICENSE.md -o LICENSE.md ||
  printf 'Canvas UI (https://canvasui.dev), Copyright (c) 2026 David Haz. MIT + Commons Clause:\nhttps://github.com/DavidHDev/canvas-ui/blob/main/LICENSE.md\n' > LICENSE.md
for ts in components/canvasui/*Vanilla.ts; do
  out="$(basename "$ts" .ts | sed 's/Vanilla$//' | tr '[:upper:]' '[:lower:]').js"
  npx --yes esbuild "$ts" --format=esm --target=es2022 --outfile="$out" --log-level=warning \
    --banner:js="/*! Canvas UI (canvasui.dev), Copyright (c) 2026 David Haz. MIT + Commons Clause: see LICENSE.md beside this file. Use it in your own site; never redistribute it on its own. */"
  echo "built $DIR/$out"
done
