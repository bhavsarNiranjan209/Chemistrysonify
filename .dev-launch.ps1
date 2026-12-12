$p = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run dev' -WorkingDirectory 'c:\chemistrysonify' -RedirectStandardOutput 'c:\chemistrysonify\dev-server-out.log' -RedirectStandardError 'c:\chemistrysonify\dev-server-err.log' -PassThru
Write-Output ("Dev server started with PID: " + $p.Id)
