#!/usr/bin/env bash
set -euo pipefail

# The devcontainer features provide Node/npm, Python 3.12, and uv.
command -v npm >/dev/null || { echo "npm is missing from the Codespace PATH." >&2; exit 1; }
command -v uv >/dev/null || { echo "uv is missing from the Codespace PATH." >&2; exit 1; }

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Installing the locked Nexova API environment..."
uv sync --project "$repo_root/services/api" --locked

for app in \
	uis/talent-pipeline-tracker \
	uis/application \
	uis/backoffice \
	uis/website; do
	echo "Installing locked dependencies for $app..."
	(cd "$repo_root/$app" && npm ci --no-audit --no-fund)
done

echo "Devcontainer setup complete."
