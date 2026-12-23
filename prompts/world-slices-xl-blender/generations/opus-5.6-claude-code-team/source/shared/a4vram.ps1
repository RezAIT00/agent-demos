# peak dedicated GPU memory of my still batches, per process (other jobs on the card do not count)
param([string]$root,[int]$minutes=45)
$max=@{};$end=(Get-Date).AddMinutes($minutes);$done=@{}
while((Get-Date) -lt $end){
  $p=Get-CimInstance Win32_Process -Filter "name='blender.exe'" | Where-Object { $_.CommandLine -match 'countries/(us|in)/stills/cp1' }
  foreach($q in $p){ $cc=[regex]::Match($q.CommandLine,'countries/(us|in)/stills').Groups[1].Value
    try{ $s=(Get-Counter "\GPU Process Memory(pid_$($q.ProcessId)_*)\Dedicated Usage" -ErrorAction Stop).CounterSamples | Measure-Object CookedValue -Sum
      $v=[math]::Round($s.Sum/1MB); if(-not $max[$cc] -or $v -gt $max[$cc]){ $max[$cc]=$v; "$cc $v" | Out-File -Append -Encoding ascii "$root\countries\$cc\cache\vram.log" } }catch{} }
  Start-Sleep -Seconds 4 }
