param([switch]$ChecksCompleted)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent
$repo = '4GeeksAcademy/MI-AI4-jsulkoski-company-project'
$source = 'integration/assignment-reconciliation'
$target = 'integration/assignment-review'
$baseline = 'b62cd43453d5b1f7dbc1501ca9188dfc55fc5f93'

function Invoke-Checked([string]$command, [string[]]$arguments) {
    & $command @arguments
    if ($LASTEXITCODE -ne 0) { throw "$command failed ($LASTEXITCODE): $arguments" }
}

Push-Location $repoRoot
try {
    if ((git branch --show-current) -ne $source) { throw "Check out $source first." }
    if (git status --porcelain) { throw 'Commit or set aside local changes before publication.' }
    if ((git remote get-url origin) -notmatch '4GeeksAcademy/MI-AI4-jsulkoski-company-project(\.git)?$') {
        throw 'origin must point to the original 4GeeksAcademy repository.'
    }
    Invoke-Checked 'gh' @('auth', 'status')
    Invoke-Checked 'git' @('fetch', 'origin')
    if ((git rev-parse origin/main) -ne $baseline) {
        throw 'Original main changed since the audit. Reconcile its new commits before publication.'
    }
    $existingTarget = git ls-remote --exit-code --heads origin "refs/heads/$target"
    $lookupStatus = $LASTEXITCODE
    if ($lookupStatus -eq 2) {
        Invoke-Checked 'git' @('push', 'origin', "${baseline}:refs/heads/$target")
    } elseif ($lookupStatus -eq 0) {
        if (($existingTarget -split '\s+')[0] -ne $baseline) {
            throw 'Review branch already exists at a different commit. Inspect it before continuing.'
        }
    } else { throw 'Unable to inspect the remote review branch.' }
    Invoke-Checked 'git' @('push', '--set-upstream', 'origin', "${source}:refs/heads/$source")
    $existingPR = gh pr list --repo $repo --base $target --head $source --state open --json url --jq '.[0].url'
    if ($LASTEXITCODE -ne 0) { throw 'Unable to check existing pull requests.' }
    if ($existingPR) { Write-Output $existingPR; return }
    $prArguments = @('pr', 'create', '--repo', $repo, '--base', $target, '--head', $source,
        '--title', 'Integrate assignment branches and consolidate Nexova API',
        '--body-file', 'docs/integration/pr-description.md')
    if (-not $ChecksCompleted) { $prArguments += '--draft' }
    Invoke-Checked 'gh' $prArguments
} finally { Pop-Location }
