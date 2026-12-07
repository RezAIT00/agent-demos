# The mind

- `mind_model.js`: the model's code, as it runs in the page (an echo-state network, seed 7).
- `wakefulness.png`: wakefulness across the film, with the thresholds.
- `loss_curves.png`, `drivers.png`: prediction error, and what drives wakefulness.
- `film_trace.json`: the same data, 10 samples a second.
- `live_tuning_test.mjs`, `live_tuning_results.txt`: how quickly three kinds of simulated visitor wake the page.

## Stage thresholds

| Stage | Wakefulness | Film time |
|---|---|---|
| notices | 0.5376 | 4.00 s |
| looks inward | 1.1162 | 11.93 s |
| breaks out | 2.0941 | 20.07 s |
| builds a world | 3.3199 | 32.13 s |
| blooms | 4.4012 | 46.28 s |

## Live tuning

The live page uses the same model and thresholds, with wakefulness gain 0.17 while the page is still plain,
0.3 once it is awake, and sleep after 7 s without movement. Simulated stage times: lively visitor 26, 43, 72,
109, 142 s; ordinary visitor 30, 48, 81, 121, 157 s; a mostly idle reader only reaches "notices", at about
195 s.
