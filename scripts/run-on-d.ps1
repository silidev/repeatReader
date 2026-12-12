param(
  [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)]
  [string[]]$CommandArgs
)

$src = Split-Path -Parent $PSScriptRoot
$dest = 'D:\helge\Prog\repeatReader'

if (-not (Test-Path $dest)) {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
}

& robocopy $src $dest /MIR /XD .git node_modules dist /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) {
  throw "robocopy mirror failed with exit code $LASTEXITCODE"
}

Push-Location $dest
try {
  $binDir = Join-Path $dest 'node_modules\.bin'
  $env:PATH = "$binDir;$env:PATH"
  & $CommandArgs[0] @($CommandArgs | Select-Object -Skip 1)
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
