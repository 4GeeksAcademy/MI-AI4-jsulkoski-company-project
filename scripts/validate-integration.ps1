param()
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent

function Invoke-Checked([string]$command, [string[]]$arguments) {
    & $command @arguments
    if ($LASTEXITCODE -ne 0) { throw "$command failed ($LASTEXITCODE): $arguments" }
}

Push-Location $repoRoot
try {
    Invoke-Checked 'git' @('diff', '--check')
    Invoke-Checked 'npm.cmd' @('ci', '--no-audit', '--no-fund')
    Invoke-Checked 'npm.cmd' @('run', 'typecheck')
    Invoke-Checked 'npm.cmd' @('run', 'build')
    Push-Location 'services/api'
    try {
        Invoke-Checked 'uv' @('sync', '--locked')
        Invoke-Checked 'uv' @('run', '--locked', 'ruff', 'check', 'src', 'tests')
        Invoke-Checked 'uv' @('run', '--locked', 'pytest', '-q')
    } finally { Pop-Location }
    foreach ($ui in @('uis/talent-pipeline-tracker', 'uis/application', 'uis/backoffice')) {
        Push-Location $ui
        try {
            # Incident assignment has no lockfile. Preserve its dependency ranges.
            if (Test-Path 'package-lock.json') {
                Invoke-Checked 'npm.cmd' @('ci', '--no-audit', '--no-fund')
            } else {
                Invoke-Checked 'npm.cmd' @('install', '--no-audit', '--no-fund')
            }
            if ($ui -ne 'uis/backoffice') { Invoke-Checked 'npm.cmd' @('run', 'lint') }
            Invoke-Checked 'npm.cmd' @('run', 'build')
        } finally { Pop-Location }
    }
    # Requires SECRET_KEY in the caller's environment or root .env.
    Invoke-Checked 'docker' @('compose', 'config', '--quiet')
} finally { Pop-Location }
