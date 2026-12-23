"""Hand placed things beside the stream at the exit rim: x, y, radius that wild trees keep free"""
SPOTS = [(261., 652.8, 7.), (249.5, 666.5, 6.5), (255.8, 630.6, 6.), (251.5, 627.5, 4.), (256.4, 657.5, 6.), (265.5, 661.5, 6.), (244., 657., 4.), (268.5, 672., 5.5)]
def clear(x, y):
    import numpy as np
    return np.minimum.reduce([np.hypot(x - a, y - b) - r for a, b, r in SPOTS]) > 0
