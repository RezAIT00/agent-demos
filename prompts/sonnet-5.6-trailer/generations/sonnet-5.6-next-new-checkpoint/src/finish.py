"""Join the rendered segments, encode H.264 and add the mix.

Writes out/sonnet-5-6_the-sixth-beat_4K60.mp4 and a 1080p60 copy.
x264 is limited to 16 threads: with every core it has crashed on this machine.
"""
import subprocess

from eleven import ROOT

BUILD = ROOT / "build"
OUT = ROOT / "out"
NAME = "sonnet-5-6_the-sixth-beat"

TAGS = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        # the encoder takes these from the frames, so write them into the bitstream as well
        "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"]


def run(args):
    subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-stats", "-y", *args], check=True)


def main():
    OUT.mkdir(exist_ok=True)
    master = OUT / f"{NAME}_4K60.mp4"
    small = OUT / f"{NAME}_1080p60.mp4"
    audio = ["-c:a", "aac", "-b:a", "320k", "-ar", "48000"]

    run(["-f", "concat", "-safe", "0", "-i", str(BUILD / "seg_2160" / "list.txt"), "-i", str(BUILD / "mix.wav"),
         "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-threads", "16", "-preset", "slow", "-crf", "18",
         "-maxrate", "110M", "-bufsize", "220M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-g", "120", *TAGS,
         *audio, "-movflags", "+faststart", "-shortest", str(master)])

    run(["-i", str(master),
         "-vf", "scale=1920:1080:flags=lanczos",
         "-c:v", "libx264", "-threads", "16", "-preset", "slow", "-crf", "18",
         "-maxrate", "36M", "-bufsize", "72M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-g", "120", *TAGS,
         "-c:a", "copy", "-movflags", "+faststart", str(small)])

    for p in (master, small):
        print(f"{p}  {p.stat().st_size / 1e6:.0f} MB")


if __name__ == "__main__":
    main()
