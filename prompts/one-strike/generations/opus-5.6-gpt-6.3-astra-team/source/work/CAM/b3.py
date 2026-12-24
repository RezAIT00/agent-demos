import sys; sys.argv=['x',sys.argv[1]]; exec(open('work/CAM/band2.py').read().split("if __name__")[0])
j=int(sys.argv[1]); k,r=[('S07',range(44,60)),('S10',range(80,96))][j]; ref=[E.rd(f'render/graded/{k}/{f:04d}.png') for f in r]; X=['-b:v','22M','-maxrate','25M','-bufsize','40M','-x264-params','chroma-qp-offset=-3']
D,mb=run(ref,X,1.,0,j+5,r[0]); m=np.mean([meas(D[i],ref[i]) for i in (4,8,12)],0); print(f"B3 {k} X dither, no film tune {mb:.1f} Mbit luma {m[0]:.2f} colour p95 {m[1]:.2f} rms {m[2]:.2f} psnr {m[3]:.1f}")
