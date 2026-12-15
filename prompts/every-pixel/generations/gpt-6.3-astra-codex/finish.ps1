$ErrorActionPreference="Stop"
$list=foreach ($n in 0,400,800,1200,1600,2000) {
  if (!(Test-Path -LiteralPath "work/chunks/$n.mp4")) {throw "Missing $n"}
  $cnt=ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "work/chunks/$n.mp4"
  if ([int]$cnt -ne [Math]::Min(400,2399-$n)) {throw "Unexpected length $n"}
  "file 'chunks/$n.mp4'"
}
if ((Get-Content work/law.json -Raw | ConvertFrom-Json).last -ne 0) {throw "Final pose differs"}
ffmpeg -v error -y -threads 8 -i work/chunks/0.mp4 -map 0:v -frames:v 1 -c:v copy work/end.mp4
if ($LASTEXITCODE -ne 0) {throw "Could not extract opening IDR"}
$list + @("file 'end.mp4'") | Set-Content work/concat.txt -Encoding ascii
ffmpeg -hide_banner -v error -y -threads 8 -f concat -safe 0 -i work/concat.txt -i work/music.wav -map 0:v:0 -map 1:a:0 -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -c:a aac -aac_coder twoloop -aac_ms 0 -aac_is 0 -aac_pns 0 -profile:a aac_low -ar 48000 -ac 2 -b:a 320k -threads 8 -t 40 -movflags +faststart every-pixel.mp4
if ($LASTEXITCODE -ne 0) {throw 'mux failure'}
ffprobe -v error -show_streams -show_format -of json every-pixel.mp4 | Set-Content work/ffprobe.json -Encoding utf8
python quality.py
if ($LASTEXITCODE -ne 0) {throw 'Picture analysis failed'}
python sound.py every-pixel.mp4
if ($LASTEXITCODE -ne 0) {throw 'Sound analysis failed'}
