$ErrorActionPreference='Stop'
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i work/list.txt -f f32le -ar 48000 -ac 2 -i work/score.f32 -map 0:v:0 -map 1:a:0 -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -profile:a aac_low -b:a 388k -aac_ms 0 -aac_tns 0 -aac_pns 0 -ar 48000 -ac 2 -t 40 -video_track_timescale 60000 -movflags +faststart+write_colr rose-window.mp4
if ($LASTEXITCODE -ne 0) {throw 'mux failed'}
ffprobe -v error -show_entries 'stream=codec_type,codec_name,profile,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,pix_fmt,color_range,color_space,color_transfer,color_primaries,sample_rate,channels,channel_layout,bit_rate:format=size,duration' -of json rose-window.mp4 | Set-Content -Encoding ascii work/probe.json
Get-Content work/probe.json
