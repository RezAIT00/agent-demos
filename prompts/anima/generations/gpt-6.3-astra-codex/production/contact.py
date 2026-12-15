import cv2,glob,numpy as np
cv2.setNumThreads(2)
files=sorted(glob.glob('review/person_*.png'),key=lambda a:int(a.split('_')[-1][:-4]))
for i in range(0,len(files),6):print([f.split('_')[-1][:-4] for f in files[i:i+6]])
images=[cv2.resize(cv2.imread(f),(216,270),interpolation=cv2.INTER_AREA) for f in files]
cv2.imwrite('review/crops.jpg',np.vstack([np.hstack(images[i:i+6]) for i in range(0,len(files),6)]),[cv2.IMWRITE_JPEG_QUALITY,97])
