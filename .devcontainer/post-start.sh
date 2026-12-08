#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -S /var/run/docker.sock ]]; then
	sudo chmod 666 /var/run/docker.sock
fi

if [[ "${CODESPACES:-false}" == "true" ]]; then
	echo "Starting Nexova services for this Codespace..."
	bash "$repo_root/start-local.sh"
else
	echo "Not running in Codespaces; start services manually with ./start-local.sh."
fi
