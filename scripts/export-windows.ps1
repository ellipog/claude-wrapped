# Packs this Windows machine's Claude Code logs and T3 history for Claude Wrapped, for when the
# Windows disk can't be mounted from the machine that runs Claude Wrapped. It only reads. Close T3 first so its database is
# settled (or copy statev2.sqlite-wal along, which this does).
#
#   powershell -ExecutionPolicy Bypass -File export-windows.ps1   -> %USERPROFILE%\claude-export-<host>.zip
#
# Then copy the zip to the machine that runs Claude Wrapped and run, from its folder:
#   calx run --release collector/wrapped.calx -- import ~/claude-export-<host>.zip windows-export
$ErrorActionPreference = 'Stop'

$out = Join-Path $env:USERPROFILE "claude-export-$env:COMPUTERNAME.zip"
$work = Join-Path ([IO.Path]::GetTempPath()) ("claude-export-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path (Join-Path $work 't3') | Out-Null
try {
    $projects = Join-Path $env:USERPROFILE '.claude\projects'
    if (Test-Path $projects) { Copy-Item $projects (Join-Path $work 'claude-projects') -Recurse }
    $userdata = Join-Path $env:USERPROFILE '.t3\userdata'
    foreach ($name in 'statev2.sqlite', 'statev2.sqlite-wal', 'statev2.sqlite-shm', 'usage-model-rates.json') {
        $f = Join-Path $userdata $name
        if (Test-Path $f) { Copy-Item $f (Join-Path $work 't3') }
    }
    Get-ChildItem $userdata -Filter 'usage-scan-cache-v*.json' -ErrorAction SilentlyContinue |
        ForEach-Object { Copy-Item $_.FullName (Join-Path $work 't3') }
    if (Test-Path $out) { Remove-Item $out }
    Compress-Archive -Path (Join-Path $work '*') -DestinationPath $out
    Write-Host "wrote $out"
} finally {
    Remove-Item -Recurse -Force -LiteralPath $work
}
