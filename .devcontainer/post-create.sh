#!/usr/bin/env bash
set -euo pipefail

# The devcontainer features provide Node/npm and Python 3.12. Install uv using
# its official installer rather than depending on a registry feature that may
# not be accessible to Codespaces during container creation.
command -v npm >/dev/null || { echo "npm is missing from the Codespace PATH." >&2; exit 1; }
if ! command -v uv >/dev/null 2>&1; then
	echo "Installing uv..."
	curl -LsSf https://astral.sh/uv/install.sh | sh
	export PATH="$HOME/.local/bin:$PATH"
fi
command -v uv >/dev/null || { echo "uv installation failed." >&2; exit 1; }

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
