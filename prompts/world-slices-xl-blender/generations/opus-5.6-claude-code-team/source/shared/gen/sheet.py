import cv2, numpy as np, sys
o, c, *f = sys.argv[1:]; c = int(c); I = [cv2.imread(x) for x in f]; h, w = I[0].shape[:2]; I = [cv2.resize(i, (w, h)) for i in I] + [np.zeros((h, w, 3), np.uint8)] * (-len(I) % c)
cv2.imwrite(o, np.vstack([np.hstack(I[k:k + c]) for k in range(0, len(I), c)]))
