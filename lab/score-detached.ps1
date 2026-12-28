# Runs the scoring in three separate hidden programs and writes down their ids, so only these are ever stopped.
Set-Location $PSScriptRoot
0..2 | ForEach-Object { $p = Start-Process node -ArgumentList "contest.ts score $_ 3 60" -WindowStyle Hidden -PassThru -RedirectStandardOutput "out\score-$_.log" -RedirectStandardError "out\score-$_.err"; $p.Id } | Out-File -Encoding ascii out\score.pids
