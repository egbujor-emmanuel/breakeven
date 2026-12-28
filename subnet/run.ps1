# Keeps the validator and the miner crew running in the background and restarts them if they stop.
# .\run.ps1 -Net 7 -Crew crew.json -ValidatorKey key.json     starts    |    .\run.ps1 -Stop     stops only what this script started
param([int]$Net, [string]$Crew, [string]$ValidatorKey, [int]$Search = 420, [int]$Players = 0, [switch]$Stop, [string]$Loop)
# Paths are turned into full ones first, so a key given by a short path is read from where you are, not from here.
foreach ($n in 'Crew', 'ValidatorKey') { $v = Get-Variable $n -ValueOnly; if ($v) { Set-Variable $n (Resolve-Path $v).Path } }
Set-Location $PSScriptRoot
$logs = Join-Path $PSScriptRoot '..\data\logs'; New-Item -ItemType Directory -Force $logs | Out-Null; $ids = Join-Path $logs 'run.pids'
if ($Loop) {
  $line = if ($Loop -eq 'validator') { "--disable-sigusr1 src/main.ts validator --net $Net --key `"$ValidatorKey`"$(if ($Players) { " --players $Players" })" } else { "--disable-sigusr1 src/main.ts miner --net $Net --crew `"$Crew`" --search $Search" }
  while ($true) {
    $p = Start-Process node -ArgumentList $line -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs\$Loop.now.log" -RedirectStandardError "$logs\$Loop.err"
    "$($p.Id) $($p.StartTime.Ticks)" | Out-File -Encoding ascii "$logs\$Loop.pid"
    $p.WaitForExit(); Get-Content "$logs\$Loop.now.log" | Add-Content "$logs\$Loop.log"; "$(Get-Date -Format HH:mm) stopped, starting again" | Add-Content "$logs\$Loop.log"; Start-Sleep 30
  }
}
function Stop-Ours($file) { if (Test-Path $file) { foreach ($l in Get-Content $file) { $id, $born = $l -split ' '; $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p -and "$($p.StartTime.Ticks)" -eq $born) { Stop-Process -Id $id -Force } }; Remove-Item $file } }
Stop-Ours $ids; Stop-Ours "$logs\validator.pid"; Stop-Ours "$logs\miner.pid"
# What they said so far is kept: starting again begins a new file.
Start-Sleep 1; foreach ($w in 'validator', 'miner') { if (Test-Path "$logs\$w.now.log") { Get-Content "$logs\$w.now.log" | Add-Content "$logs\$w.log"; Remove-Item "$logs\$w.now.log" } }
if ($Stop) { 'stopped'; exit }
'validator', 'miner' | ForEach-Object { $p = Start-Process powershell -WindowStyle Hidden -PassThru -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Loop $_ -Net $Net -Crew `"$Crew`" -ValidatorKey `"$ValidatorKey`" -Search $Search -Players $Players"; "$($p.Id) $($p.StartTime.Ticks)" } | Out-File -Encoding ascii $ids
"started for subnet $Net"
