$ErrorActionPreference='Stop'
Set-Location "<this folder>"
$parts = @('src\00_head.html','src\10_island.js','src\20_water_islets.js','src\30_landmarks.js','src\40_shibuya_train.js','src\50_gardens.js','src\60_life.js','src\90_main.js')
$out = @()
foreach ($p in $parts) { $out += (Get-Content $p) }
$out += '</script>'
$out += '</body>'
$out += '</html>'
[System.IO.File]::WriteAllLines("<this folder>\tokyo.html", $out, (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("built " + (Get-Item tokyo.html).Length + " bytes")