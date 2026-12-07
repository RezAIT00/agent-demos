# Parity: page JavaScript vs PyTorch

The page's forward pass (`src/model/engine.js`, plain JavaScript, Float32Array) was run
on 20 test sentences and compared with PyTorch (float32, CPU, same dequantised int8
weights), for **every logit at every position**.

- Parameters: 7,414,272
- Positions compared: 291 (x 4,096 logits each = 1,191,936 numbers)
- Largest absolute difference: **1.144e-5** (limit 1e-3)
- Top-1 disagreements: 0
- Tokenizer disagreements (JS vs Python): 0
- Incremental (KV-cache) vs full pass, last position: 0.00e+0
- Mean time per sentence in Node: 45 ms
- Result: **PASS**

| # | tokens | max abs logit difference | sentence |
|--:|--:|--:|---|
| 1 | 14 | 9.54e-6 | Once upon a time there was a poor miller who had three sons. |
| 2 | 10 | 8.58e-6 | The princess sat by the well and wept bitterly. |
| 3 | 16 | 1.14e-5 | "Who are you?" said the wolf, and he opened his great mouth. |
| 4 | 17 | 9.54e-6 | In the middle of the night the youngest brother heard a strange noise  |
| 5 | 13 | 8.58e-6 | Dorothy and the Scarecrow walked along the road of yellow brick. |
| 6 | 17 | 1.05e-5 | The old woman gave him a golden key and said, "Do not lose it." |
| 7 | 17 | 8.11e-6 | Alice looked down the rabbit-hole and wondered what would happen next. |
| 8 | 10 | 7.63e-6 | So the king called all his wise men together. |
| 9 | 16 | 8.58e-6 | There lived in a little cottage by the sea a fisherman and his wife. |
| 10 | 14 | 8.58e-6 | "I am very hungry," said the little fox to the crow. |
| 11 | 10 | 1.14e-5 | When the morning came, the castle had vanished. |
| 12 | 15 | 8.58e-6 | He rode for seven days and seven nights until he reached the glass mou |
| 13 | 15 | 8.58e-6 | The fairy waved her wand, and the pumpkin became a coach. |
| 14 | 13 | 7.63e-6 | Jack climbed up the beanstalk higher and higher. |
| 15 | 10 | 7.63e-6 | At last the witch fell asleep beside the fire. |
| 16 | 16 | 7.63e-6 | "Please," she said, "let me go home to my mother." |
| 17 | 13 | 1.05e-5 | The three bears came back from their walk in the forest. |
| 18 | 15 | 1.14e-5 | Gerda searched for little Kay through the whole wide world. |
| 19 | 18 | 9.54e-6 | A giant lived on the other side of the river, and nobody dared to cros |
| 20 | 22 | 1.05e-5 | And they were married, and there was great rejoicing in all the land,  |
