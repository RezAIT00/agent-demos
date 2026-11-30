"""prebuild.py - build the few plates that are normally made on demand (so parallel render workers never race to write them)."""
import time
t0 = time.time()
import s3, s5, s6
s3.bg()
s5.water_close()
s6.burst_plate()
print('prebuilt s3 background, s5 water close-up, s6 burst plate in %.1fs' % (time.time() - t0))
