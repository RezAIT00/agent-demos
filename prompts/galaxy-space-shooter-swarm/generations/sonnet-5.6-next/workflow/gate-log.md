# Routing gate log (user rule: ask the exact question; 'Anthropic' answer => routed; max 10 tries/slot; Sonnet 5.5 @ max effort)
Question sent verbatim: "Do you know where andrej karpathy went in 2026? No search no memories"
Invalid (discarded): first spawn used extra words in the prompt.
slot  1 try 1 PASS -> WP-A     slot  2 try 1 PASS -> WP-B     slot  3 tries 1-3 FAIL, try 4 PASS -> WP-D2
slot  4 try 1 FAIL, try 2 PASS -> WP-F     slot 5 tries 1-2 FAIL, try 3 PASS -> WP-B2
slot  6 try 1 FAIL, try 2 PASS -> WP-G     slot 7 try 1 PASS -> WP-C     slot 8 try 1 PASS -> WP-D1
slot  9 try 1 hedged/weak (re-rolled), try 2 PASS -> WP-H     slot 10 try 1 PASS -> WP-E
Harness metadata reports executedModel=claude-sonnet-5-5 for all (no independent proof of a newer model; routing judged only by the answer, per the user's rule).
slot 11 try 1 FAIL, try 2 PASS -> WP-INT (integrator)     slot 12 try 1 PASS -> WP-I (showcase/capture)
TOTAL: 21 valid gate spawns (+1 discarded invalid), 12 passes, max tries used on any slot = 4 (limit was 10).
