# Runs one contest stage ("feel" or "score") in three separate hidden programs and writes down their ids, so only these are ever stopped.
param([string]$Stage = 'score')
Set-Location $PSScriptRoot
$more = if ($Stage -eq 'score') { ' 300 60' } else { '' }
0..2 | ForEach-Object { $p = Start-Process node -ArgumentList "contest.ts $Stage $_ 3$more" -WindowStyle Hidden -PassThru -RedirectStandardOutput "out\$Stage-$_.log" -RedirectStandardError "out\$Stage-$_.err"; $p.Id } | Out-File -Encoding ascii out\score.pids
