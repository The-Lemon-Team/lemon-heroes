param(
  [string]$TargetHost = "192.168.1.100",
  [string]$SshUser = "Ilege",
  [string]$RemoteDir = "C:\Users\Ilege\projects\LemonStack\lemon-heroes",
  [string]$ComposeFile = "docker-compose.yml",
  [string]$ProjectName = "lemon-heroes",
  [switch]$SkipTests,
  [switch]$NoCache
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

$env:HTTP_PROXY = $null
$env:HTTPS_PROXY = $null
$env:http_proxy = $null
$env:https_proxy = $null

$noProxyItems = @($env:NO_PROXY -split ',' | Where-Object { $_ -and $_.Trim() -ne '' })
foreach ($item in @("localhost", "127.0.0.1", $TargetHost)) {
  if ($noProxyItems -notcontains $item) { $noProxyItems += $item }
}
$env:NO_PROXY = ($noProxyItems -join ',')
$env:no_proxy = $env:NO_PROXY

Push-Location $RepoRoot
try {
  if (-not $SkipTests) {
    Write-Host "==> Running SDK & server test suites before deploy ..." -ForegroundColor Cyan
    npm run test:sdk
    if ($LASTEXITCODE -ne 0) { throw "SDK tests failed (exit $LASTEXITCODE)" }
    npm run test:server
    if ($LASTEXITCODE -ne 0) { throw "Server tests failed (exit $LASTEXITCODE)" }
  }

  Write-Host "==> Running production build & packing Docker deps ..." -ForegroundColor Cyan
  & (Join-Path $PSScriptRoot "build-prod.ps1") -PackDeps -CleanDeps

  $sshTarget = "$SshUser@$TargetHost"
  $archivePath = Join-Path $env:TEMP "lemon-heroes-deploy.tar.gz"
  if (Test-Path $archivePath) { Remove-Item -Force $archivePath }

  Write-Host "==> Packaging deployment bundle for SSH transfer to $sshTarget ..." -ForegroundColor Cyan
  & tar -czf $archivePath `
    --exclude="node_modules" `
    --exclude="dist" `
    --exclude=".test-dist" `
    --exclude=".angular" `
    --exclude=".git" `
    --exclude="coverage" `
    --exclude="tmp" `
    --exclude="temp" `
    --exclude=".env" `
    --exclude="server/uploads" `
    .
  if ($LASTEXITCODE -ne 0) { throw "Failed to create deployment tarball" }

  $remoteTmpTar = "lemon-heroes-deploy.tar.gz"
  Write-Host "==> Uploading deployment bundle to $sshTarget ..." -ForegroundColor Cyan
  & scp -o BatchMode=yes $archivePath "${sshTarget}:$remoteTmpTar"
  if ($LASTEXITCODE -ne 0) { throw "SCP upload to $sshTarget failed" }

  Remove-Item -Force $archivePath -ErrorAction SilentlyContinue

  $noCacheFlag = if ($NoCache) { "--no-cache" } else { "" }
  $remotePs = @"
`$ErrorActionPreference = 'Stop'
if (-not (Test-Path '$RemoteDir')) { New-Item -ItemType Directory -Force -Path '$RemoteDir' | Out-Null }
Remove-Item -Recurse -Force '$RemoteDir\server\.docker-deps' -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force '$RemoteDir\web\.docker-deps' -ErrorAction SilentlyContinue
tar -xzf '$remoteTmpTar' -C '$RemoteDir'
if (`$LASTEXITCODE -ne 0) { throw 'tar extract failed' }
Remove-Item -Force '$remoteTmpTar' -ErrorAction SilentlyContinue
Set-Location '$RemoteDir'
docker compose -p $ProjectName -f $ComposeFile up -d postgres
if (`$LASTEXITCODE -ne 0) { throw 'postgres up failed' }
`$buildArgs = @('compose', '-p', '$ProjectName', '-f', '$ComposeFile', 'build')
if ('$NoCache' -eq 'True') { `$buildArgs += '--no-cache' }
`$dockerInfo = (docker info 2>`$null | Out-String)
if (`$dockerInfo -match 'http\.docker\.internal:3128') {
  `$buildArgs += @('--build-arg', 'HTTP_PROXY=http://http.docker.internal:3128', '--build-arg', 'HTTPS_PROXY=http://http.docker.internal:3128')
}
`$buildArgs += @('api', 'web')
& docker @buildArgs
if (`$LASTEXITCODE -ne 0) { throw 'docker compose build failed' }
docker compose -p $ProjectName -f $ComposeFile up -d --no-deps api mcp web
if (`$LASTEXITCODE -ne 0) { throw 'docker compose up failed' }
docker compose -p $ProjectName -f $ComposeFile ps
"@
  $encodedCmd = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($remotePs))

  Write-Host "==> Building & starting containers on $sshTarget ..." -ForegroundColor Cyan
  & ssh -o BatchMode=yes $sshTarget "powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand $encodedCmd"
  if ($LASTEXITCODE -ne 0) { throw "Remote deployment command failed (exit $LASTEXITCODE)" }

  Write-Host "==> Verifying production endpoints on $TargetHost ..." -ForegroundColor Cyan
  Start-Sleep -Seconds 5
  $health = Invoke-RestMethod -Uri "http://$($TargetHost):3050/api/health" -TimeoutSec 15
  Write-Host "    API /api/health: $($health | ConvertTo-Json -Compress)" -ForegroundColor Green

  $mcpHealth = Invoke-RestMethod -Uri "http://$($TargetHost):4350/health" -TimeoutSec 15
  Write-Host "    MCP :4350/health: $($mcpHealth | ConvertTo-Json -Compress)" -ForegroundColor Green

  $webResp = Invoke-WebRequest -Uri "http://$($TargetHost):4250/" -UseBasicParsing -TimeoutSec 15
  Write-Host "    Web :4250/ status: $($webResp.StatusCode)" -ForegroundColor Green
} finally {
  Pop-Location
}
