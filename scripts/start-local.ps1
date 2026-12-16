param(
    [ValidateSet('all', 'api', 'tracker', 'incidents', 'suppliers', 'website', 'candidate')]
    [string]$Service = 'all',
    [switch]$SkipInstall
)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent
$runtimeRoot = Join-Path (Split-Path $repoRoot -Parent) 'local-servers'
$previewRoot = Join-Path $runtimeRoot 'candidate-preview'

function Invoke-Checked([string]$command, [string[]]$arguments) {
    & $command @arguments
    if ($LASTEXITCODE -ne 0) { throw "$command failed ($LASTEXITCODE): $arguments" }
}

Set-Location $repoRoot
if ($Service -ne 'all') {
    switch ($Service) {
        'api' {
            Set-Location (Join-Path $repoRoot 'services/api')
            Invoke-Checked 'uv' @('run', '--locked', 'uvicorn', 'api.main:app', '--host', '127.0.0.1', '--port', '8000')
        }
        'tracker' { Set-Location (Join-Path $repoRoot 'uis/talent-pipeline-tracker'); Invoke-Checked 'npm.cmd' @('run', 'dev', '--', '--hostname', '127.0.0.1', '--port', '3000') }
        'incidents' { Set-Location (Join-Path $repoRoot 'uis/backoffice'); Invoke-Checked 'npm.cmd' @('run', 'dev', '--', '--host', '127.0.0.1') }
        'suppliers' { Set-Location (Join-Path $repoRoot 'uis/application'); Invoke-Checked 'npm.cmd' @('run', 'dev', '--', '--hostname', '127.0.0.1') }
        'website' { Invoke-Checked 'python' @('-u', '-m', 'http.server', '3003', '--bind', '127.0.0.1', '--directory', (Join-Path $repoRoot 'uis/website')) }
        'candidate' { Invoke-Checked 'python' @('-u', '-m', 'http.server', '3004', '--bind', '127.0.0.1', '--directory', $previewRoot) }
    }
    return
}

foreach ($command in @('uv', 'npm.cmd', 'python')) { Get-Command $command -ErrorAction Stop | Out-Null }
New-Item -ItemType Directory -Path $runtimeRoot, $previewRoot -Force | Out-Null

if (-not $SkipInstall) {
    Push-Location (Join-Path $repoRoot 'services/api')
    try { Invoke-Checked 'uv' @('sync', '--locked') } finally { Pop-Location }
    Invoke-Checked 'npm.cmd' @('ci', '--no-audit', '--no-fund')
    foreach ($ui in @('uis/talent-pipeline-tracker', 'uis/application', 'uis/backoffice')) {
        Push-Location (Join-Path $repoRoot $ui)
        try {
            if (Test-Path 'package-lock.json') { Invoke-Checked 'npm.cmd' @('ci', '--no-audit', '--no-fund') }
            else { Invoke-Checked 'npm.cmd' @('install', '--no-audit', '--no-fund') }
        } finally { Pop-Location }
    }
}
Invoke-Checked 'npm.cmd' @('run', 'build')
Copy-Item -LiteralPath (Join-Path $repoRoot 'src'), (Join-Path $repoRoot 'dist'), (Join-Path $repoRoot 'index.html') -Destination $previewRoot -Recurse -Force

# Keep test records separate from the student's committed supplier database.
if (-not $env:SECRET_KEY) { $env:SECRET_KEY = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N') }
$env:DATABASE_PATH = 'data/local-test-auth.json'
$env:SUPPLIER_DB_PATH = 'data/local-test-suppliers.json'
$env:API_INTERNAL_URL = 'http://127.0.0.1:8000'
$env:SUPPLIER_API_INTERNAL_URL = 'http://127.0.0.1:8000'
Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue

$servers = @(
    @{ Name = 'api'; Port = 8000; URL = 'http://127.0.0.1:8000/docs'; Probe = 'http://127.0.0.1:8000/openapi.json' },
    @{ Name = 'tracker'; Port = 3000; URL = 'http://127.0.0.1:3000'; Probe = 'http://127.0.0.1:3000' },
    @{ Name = 'incidents'; Port = 3001; URL = 'http://127.0.0.1:3001'; Probe = 'http://127.0.0.1:3001' },
    @{ Name = 'suppliers'; Port = 3002; URL = 'http://127.0.0.1:3002/suppliers'; Probe = 'http://127.0.0.1:3002/suppliers' },
    @{ Name = 'website'; Port = 3003; URL = 'http://127.0.0.1:3003'; Probe = 'http://127.0.0.1:3003' },
    @{ Name = 'candidate'; Port = 3004; URL = 'http://127.0.0.1:3004/src/index.html'; Probe = 'http://127.0.0.1:3004/src/index.html' }
)
$launched = @()
$shell = (Get-Process -Id $PID).Path
foreach ($server in $servers) {
    if (Get-NetTCPConnection -State Listen -LocalPort $server.Port -ErrorAction SilentlyContinue) {
        Write-Warning "Port $($server.Port) is already in use. Leaving that server unchanged."
        continue
    }
    $child = Start-Process -FilePath $shell -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile', '-File', ('"' + $PSCommandPath + '"'), '-Service', $server.Name) -RedirectStandardOutput (Join-Path $runtimeRoot "$($server.Name).out.log") -RedirectStandardError (Join-Path $runtimeRoot "$($server.Name).err.log")
    $launched += [pscustomobject]@{ Name = $server.Name; ProcessId = $child.Id; Port = $server.Port }
}
$launched | ConvertTo-Json | Set-Content (Join-Path $runtimeRoot 'processes.json')

foreach ($server in $servers) {
    $ready = $false
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $server.Probe -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if ($ready) { Start-Process $server.URL; Write-Output "$($server.Name): $($server.URL)" }
    else { Write-Warning "$($server.Name) did not become ready. See $runtimeRoot\$($server.Name).err.log" }
}
Write-Output "Server logs and process IDs: $runtimeRoot"
Write-Output 'Create a test account in the incident or supplier UI, then use the same credentials in the other UI.'
