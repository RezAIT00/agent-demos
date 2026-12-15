param([int]$First=0,[int]$Until=2400)
$ErrorActionPreference="Stop"
$env:WIDTH="1080"
$env:SS="2"
for ($n=$First; $n -lt $Until; $n+=400) {
  $end=[Math]::Min($n+400,2399)
  if (Test-Path -LiteralPath "work/chunks/$n.mp4") {continue}
  node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name every-pixel -- node shoot.cjs film chunks $n $end
  if ($LASTEXITCODE -ne 0) {throw "Capture failed at $n"}
  python quality.py $n
  if ($LASTEXITCODE -ne 0) {throw "Decode failed at $n"}
}
