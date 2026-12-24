p='work/CAM/shots.py'; s=open(p,encoding='utf8').read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("keys(N, {0: -8.55, 70: -8.55, 109: -8.40}, 5), zc]","keys(N, {0: -8.55, 66: -8.55, 109: -8.27}, 7), zc]")                 # still floating in at the cut
r("q = lin(N, 0., 1., .1, .4); L = 150.","q = lin(N, 0., 1., .45, .45); L = 150.")                                       # slider starts heavy
r("kick = np.where(n >= hit, np.exp(-(n - hit) / 6.) * np.sin((n - hit) * 1.3), 0)","kick = np.where(n >= hit, np.exp(-(n - hit) / 7.) * np.sin((n - hit) * .95), 0); kick = gaussian_filter1d(kick, .6)")
r("np.exp(-(n - splash) / 4.) * np.sin((n - splash) * 1.2), 0)","np.exp(-(n - splash) / 5.) * np.sin((n - splash) * .95), 0); kick = gaussian_filter1d(kick, .6)")
r("splash - 2: 1 / 3.7, splash + 8: 1 / .49, 97: 1 / .49}, 1.4)","splash - 4: 1 / 3.7, splash + 11: 1 / .49, 97: 1 / .49}, 2.4)")
r("rack=splash - 2)","rack=splash - 4)")
open(p,'w',encoding='utf8').write(s)
