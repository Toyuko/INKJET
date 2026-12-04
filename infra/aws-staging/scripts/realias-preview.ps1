# Point https://inkjetprint.vercel.app at the latest Ready Preview deployment
# for toyukos-projects/web. Run from apps/web (linked) or repo after vercel login.
# Does NOT deploy production. Does NOT purchase domains.

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\..\..\apps\web")

$json = vercel ls --json 2>$null | Out-String
$deployments = ($json | ConvertFrom-Json).deployments
$preview = $deployments |
  Where-Object { $_.state -eq "READY" -and ($_.target -eq "preview" -or -not $_.target) } |
  Select-Object -First 1

if (-not $preview) {
  Write-Error "No Ready preview deployment found."
}

$url = $preview.url -replace '^https://', ''
Write-Host "Aliasing inkjetprint.vercel.app -> $url"
vercel alias set $url inkjetprint.vercel.app
Write-Host "Done. Verify: https://inkjetprint.vercel.app/"
