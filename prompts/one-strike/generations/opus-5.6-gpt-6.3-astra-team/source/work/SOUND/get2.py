from get import fetch,concurrent
with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,"""saber SamsterBirdies 581594
sheath Vrymaa 770035
knife 2create 668607
sparks RytmenPinnen 102264
weld kyles 453689
court conleec 149237
patter Audeption 474168
pour Alex_hears_things 812614""".splitlines()))
