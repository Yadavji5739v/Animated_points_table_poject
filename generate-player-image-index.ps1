$ErrorActionPreference = "Stop"

$imagesRoot = Join-Path (Join-Path $PSScriptRoot "assets") "player-images"
$outputPath = Join-Path $PSScriptRoot "player-image-index.js"
if (-not (Test-Path -LiteralPath $imagesRoot -PathType Container)) {
  throw "Player image folder not found: $imagesRoot"
}

$index = [ordered]@{}
Get-ChildItem -LiteralPath $imagesRoot -Directory | Sort-Object Name | ForEach-Object {
  $teamFolder = $_
  $index[$teamFolder.Name] = @(
    Get-ChildItem -LiteralPath $teamFolder.FullName -File |
      Where-Object { $_.Extension -match '^\.(png|jpe?g|webp)$' } |
      Sort-Object Name |
      ForEach-Object { $_.Name }
  )
}

$json = $index | ConvertTo-Json -Depth 5 -Compress
Set-Content -LiteralPath $outputPath -Value "window.PLAYER_IMAGE_INDEX = $json;" -Encoding UTF8
Write-Output "Updated player image index: $outputPath"
