param(
  [switch]$PackDeps,
  [switch]$CleanDeps
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

Push-Location $RepoRoot
try {
  Write-Host "==> [1/3] Building @lemon/heroes-sdk ..." -ForegroundColor Cyan
  npm --prefix packages/heroes-sdk run build
  if ($LASTEXITCODE -ne 0) { throw "SDK build failed (exit $LASTEXITCODE)" }

  Write-Host "==> [2/3] Building NestJS API & MCP server (server/dist) ..." -ForegroundColor Cyan
  npm --prefix server run build
  if ($LASTEXITCODE -ne 0) { throw "Server build failed (exit $LASTEXITCODE)" }

  Write-Host "==> [3/3] Building Angular production bundles (web/dist) ..." -ForegroundColor Cyan
  npm --prefix web run build
  if ($LASTEXITCODE -ne 0) { throw "Web production build failed (exit $LASTEXITCODE)" }

  if ($PackDeps) {
    Write-Host "==> Packing workspace @lemon/* dependencies into .docker-deps ..." -ForegroundColor Cyan
    $serverDepsDir = Join-Path $RepoRoot "server\.docker-deps"
    $webDepsDir = Join-Path $RepoRoot "web\.docker-deps"
    if ($CleanDeps) {
      if (Test-Path $serverDepsDir) { Remove-Item -Recurse -Force $serverDepsDir }
      if (Test-Path $webDepsDir) { Remove-Item -Recurse -Force $webDepsDir }
    }
    New-Item -ItemType Directory -Force -Path $serverDepsDir | Out-Null
    New-Item -ItemType Directory -Force -Path $webDepsDir | Out-Null

    $serverPkgs = @(
      "..\lemon-actions\packages\core-combinator",
      "..\lemon-actions\packages\core-combinator-sdk",
      "..\lemon-actions\packages\lemon-contracts",
      "..\lemon-actions\packages\lemon-media-hub-neurons",
      "..\lemon-actions\packages\lemon-seasons-neurons",
      "..\lemon-seasons\packages\seasons-sdk",
      "..\lemon-space\packages\space-sdk"
    )
    $webPkgs = @(
      "..\lemon-actions\packages\lemon-contracts",
      "..\lemon-space\packages\space-sdk",
      "..\lemon-themes"
    )

    function Pack-LocalPkg {
      param([string]$RelPath, [string]$DestDir)
      $abs = Resolve-Path (Join-Path $RepoRoot $RelPath) -ErrorAction SilentlyContinue
      if (-not $abs) {
        throw "Missing sibling package: $RelPath"
      }
      $pkgJson = Get-Content (Join-Path $abs "package.json") -Raw | ConvertFrom-Json
      $hasDist = Test-Path (Join-Path $abs "dist")
      $usesPnpm = $pkgJson.scripts -and $pkgJson.scripts.build -and ($pkgJson.scripts.build -match '\bpnpm\b')
      $hasPnpm = [bool](Get-Command pnpm -ErrorAction SilentlyContinue)
      if ($pkgJson.scripts -and $pkgJson.scripts.build -and (-not $usesPnpm -or $hasPnpm)) {
        npm --prefix $abs run build | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Build failed for sibling package $RelPath" }
      } elseif (-not $hasDist) {
        throw "Sibling package $RelPath requires pnpm to build and has no dist/ directory"
      }
      Push-Location $DestDir
      try {
        npm pack $abs --silent | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "npm pack failed for $RelPath" }
      } finally {
        Pop-Location
      }
    }

    foreach ($p in $serverPkgs) { Pack-LocalPkg -RelPath $p -DestDir $serverDepsDir }
    foreach ($p in $webPkgs) { Pack-LocalPkg -RelPath $p -DestDir $webDepsDir }
    Write-Host "    Packed server/.docker-deps and web/.docker-deps." -ForegroundColor Green
  }

  Write-Host "✅ Production build completed cleanly." -ForegroundColor Green
} finally {
  Pop-Location
}
