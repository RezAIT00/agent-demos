from get import concurrent,fetch
with concurrent.futures.ThreadPoolExecutor(3) as pool:
 list(pool.map(fetch,"""hollow Sejebel 395283
timber CosmoX45 723568
clatter vibe_crc 59319
bolt cognito%20perceptu 721072
sky JPBILLINGSLEYJR 570351
snapbolt Infinita08 729539""".splitlines()))

