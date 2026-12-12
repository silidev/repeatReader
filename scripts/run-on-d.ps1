param(
  [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)]
  [string[]]$CommandArgs
)

$src = Split-Path -Parent $PSScriptRoot
$dest = 'D:\helge\Prog\JS\repeatReader'

if (-not (Test-Path $dest)) {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
}

foreach ($dir in @('src', 'tests', 'public')) {
  $link = Join-Path $dest $dir
  if (-not (Test-Path $link)) {
    New-Item -ItemType Junction -Path $link -Target (Join-Path $src $dir) | Out-Null
  }
}

Copy-Item "$src\index.html", "$src\package.json", "$src\package-lock.json", "$src\tsconfig.json", "$src\vite.config.ts" -Destination $dest -Force

Push-Location $dest
try {
  $binDir = Join-Path $dest 'node_modules\.bin'
  $env:PATH = "$binDir;$env:PATH"
  & $CommandArgs[0] @($CommandArgs | Select-Object -Skip 1)
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
