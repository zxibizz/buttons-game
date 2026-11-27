# Level tuning

Written by `node tools/tune.mjs` (2026-11-27): each level played 240 times by the casual bot (the moves are tuned on it), 120 by random, 80 by greedy; shares are wins within the move limit. "at half" — the median share of the goals done at half the moves.

| № | kind | moves | stars | random | casual | greedy | at half | obstacles | flags |
|---|---|---|---|---|---|---|---|---|---|
| 1 | teach | 10 | 6/7 | 84% | 99% | 100% | 100% | — |  |
| 2 | teach | 11 | 5/7 | 54% | 98% | 99% | 90% | — |  |
| 3 | teach | 13 | 6/8 | 62% | 98% | 100% | 94% | — |  |
| 4 | teach | 13 | 5/7 | 48% | 97% | 96% | 83% | — |  |
| 5 | teach | 14 | 6/9 | 50% | 98% | 100% | 98% | — |  |
| 6 | teach | 16 | 8/10 | 50% | 99% | 100% | 100% | — |  |
| 7 | teach | 20 | 8/11 | 69% | 98% | 100% | 94% | — |  |
| 8 | teach | 21 | 8/11 | 43% | 98% | 100% | 85% | — |  |
| 9 | teach | 23 | 9/12 | 64% | 98% | 99% | 85% | — |  |
| 10 | boss | 11 | 3/4 | 17% | 70% | 74% | 44% | boss |  |
| 11 | teach | 10 | 6/7 | 52% | 99% | 100% | 100% | patch |  |
| 12 | easy | 15 | 6/9 | 19% | 90% | 98% | 89% | patch |  |
| 13 | easy | 10 | 4/6 | 22% | 94% | 95% | 94% | patch |  |
| 14 | normal | 12 | 4/5 | 6% | 77% | 89% | 82% | patch |  |
| 15 | normal | 19 | 6/10 | 14% | 79% | 94% | 82% | patch |  |
| 16 | easy | 30 | 14/19 | 25% | 89% | 99% | 94% | patch |  |
| 17 | normal | 10 | 3/5 | 11% | 76% | 88% | 67% | patch |  |
| 18 | normal | 30 | 7/13 | 8% | 76% | 89% | 84% | patch |  |
| 19 | hard | 31 | 9/15 | 1% | 52% | 74% | 67% | patch |  |
| 20 | boss | 15 | 4/7 | 24% | 70% | 83% | 50% | boss |  |
| 21 | teach | 10 | 6/7 | 49% | 99% | 100% | 100% | box |  |
| 22 | easy | 14 | 6/8 | 9% | 90% | 98% | 83% | box |  |
| 23 | normal | 19 | 5/8 | 27% | 76% | 88% | 70% | box |  |
| 24 | easy | 10 | 4/6 | 25% | 95% | 98% | 92% | box, patch |  |
| 25 | normal | 25 | 8/14 | 4% | 75% | 88% | 69% | box |  |
| 26 | easy | 17 | 6/8 | 36% | 89% | 95% | 80% | box |  |
| 27 | normal | 25 | 8/12 | 17% | 75% | 95% | 83% | box, patch |  |
| 28 | normal | 19 | 7/9 | 10% | 76% | 95% | 77% | box, patch |  |
| 29 | hard | 35 | 8/14 | 1% | 50% | 80% | 50% | box |  |
| 30 | boss | 16 | 4/7 | 16% | 77% | 83% | 54% | patch, boss |  |
| 31 | teach | 12 | 6/8 | 34% | 97% | 99% | 100% | lock |  |
| 32 | easy | 14 | 6/9 | 28% | 90% | 91% | 75% | lock |  |
| 33 | normal | 21 | 8/12 | 43% | 77% | 91% | 75% | box, lock |  |
| 34 | normal | 13 | 5/7 | 13% | 78% | 93% | 85% | lock, patch |  |
| 35 | hard | 20 | 4/8 | 4% | 51% | 78% | 75% | box, lock |  |
| 36 | easy | 18 | 7/10 | 33% | 88% | 94% | 84% | lock |  |
| 37 | normal | 39 | 15/22 | 28% | 75% | 94% | 79% | box, lock |  |
| 38 | normal | 10 | 4/5 | 14% | 78% | 91% | 83% | lock, patch |  |
| 39 | hard | 25 | 5/10 | 8% | 53% | 81% | 72% | box, lock, patch |  |
| 40 | boss | 21 | 5/9 | 12% | 72% | 79% | 54% | boss |  |
| 41 | teach | 10 | 6/7 | 55% | 98% | 98% | 100% | stone |  |
| 42 | easy | 16 | 6/10 | 12% | 89% | 96% | 67% | stone |  |
| 43 | normal | 23 | 8/13 | 18% | 75% | 96% | 75% | box, stone |  |
| 44 | normal | 19 | 6/9 | 13% | 76% | 91% | 71% | stone, patch |  |
| 45 | hard | 31 | 8/15 | 4% | 51% | 80% | 50% | stone |  |
| 46 | easy | 22 | 11/14 | 41% | 90% | 100% | 88% | stone, lock |  |
| 47 | normal | 28 | 11/17 | 28% | 75% | 93% | 75% | box, stone |  |
| 48 | normal | 27 | 10/15 | 14% | 79% | 96% | 92% | stone, patch | early: 92% done at half the moves |
| 49 | hard | 24 | 6/11 | 0% | 51% | 78% | 69% | stone, lock |  |
| 50 | boss | 27 | 8/12 | 30% | 71% | 89% | 58% | boss |  |
| 51 | teach | 10 | 8/9 | 28% | 98% | 100% | 100% | burr |  |
| 52 | easy | 10 | 6/7 | 13% | 90% | 100% | 100% | burr |  |
| 53 | normal | 22 | 12/16 | 15% | 76% | 100% | 92% | box, burr | early: 92% done at half the moves |
| 54 | easy | 11 | 5/7 | 17% | 91% | 99% | 96% | burr, patch |  |
| 55 | hard | 18 | 6/10 | 4% | 53% | 74% | 75% | lock, burr |  |
| 56 | easy | 16 | 6/9 | 41% | 90% | 96% | 88% | burr |  |
| 57 | normal | 16 | 11/13 | 31% | 76% | 95% | 100% | box, burr | early: 100% done at half the moves |
| 58 | normal | 15 | 5/8 | 8% | 75% | 90% | 80% | box, burr |  |
| 59 | hard | 40 | 12/18 | 1% | 50% | 93% | 79% | box, burr, patch |  |
| 60 | boss | 16 | 4/7 | 15% | 74% | 73% | 59% | boss |  |
| 61 | teach | 15 | 9/11 | 35% | 97% | 98% | 100% | thimble | losses end far from the goal (36% done) |
| 62 | easy | 22 | 9/12 | 8% | 91% | 96% | 67% | — |  |
| 63 | normal | 30 | 12/17 | 10% | 75% | 95% | 83% | box |  |
| 64 | normal | 23 | 7/11 | 3% | 76% | 96% | 67% | patch |  |
| 65 | hard | 35 | 8/15 | 1% | 51% | 89% | 67% | stone, lock |  |
| 66 | easy | 22 | 9/13 | 29% | 90% | 93% | 82% | — |  |
| 67 | normal | 34 | 16/23 | 19% | 76% | 93% | 75% | box |  |
| 68 | normal | 21 | 7/11 | 3% | 80% | 98% | 67% | burr |  |
| 69 | hard | 29 | 7/12 | 0% | 51% | 90% | 68% | lock, patch |  |
| 70 | boss | 32 | 9/14 | 33% | 71% | 99% | 59% | boss |  |
| 71 | normal | 10 | 3/5 | 17% | 80% | 90% | 50% | box | losses end far from the goal (41% done) |
| 72 | normal | 37 | 10/20 | 15% | 76% | 99% | 70% | box |  |
| 73 | easy | 38 | 15/21 | 14% | 90% | 98% | 94% | stone, patch |  |
| 74 | normal | 40 | 13/22 | 9% | 76% | 95% | 75% | stone, lock |  |
| 75 | hard | 22 | 5/9 | 5% | 50% | 74% | 33% | box, patch |  |
| 76 | easy | 16 | 8/10 | 18% | 89% | 99% | 88% | box, burr |  |
| 77 | normal | 23 | 6/10 | 49% | 76% | 86% | 78% | box |  |
| 78 | normal | 17 | 5/8 | 6% | 75% | 84% | 77% | lock, patch |  |
| 79 | hard | 30 | 10/17 | 2% | 50% | 80% | 71% | box, stone, burr |  |
| 80 | boss | 21 | 5/9 | 22% | 75% | 80% | 54% | box, boss |  |
| 81 | easy | 16 | 7/10 | 13% | 91% | 96% | 92% | patch |  |
| 82 | normal | 31 | 9/14 | 23% | 76% | 96% | 82% | lock, patch |  |
| 83 | normal | 22 | 6/10 | 20% | 76% | 93% | 78% | patch |  |
| 84 | normal | 30 | 11/16 | 9% | 75% | 94% | 69% | lock |  |
| 85 | hard | 21 | 12/16 | 5% | 51% | 85% | 75% | box, burr | mixed 2.0 times a game |
| 86 | normal | 30 | 7/11 | 23% | 76% | 86% | 72% | box, lock |  |
| 87 | normal | 19 | 8/12 | 35% | 77% | 98% | 75% | box |  |
| 88 | normal | 32 | 12/18 | 20% | 75% | 95% | 90% | patch | early: 90% done at half the moves |
| 89 | hard | 22 | 6/10 | 5% | 52% | 73% | 65% | box, stone, patch |  |
| 90 | boss | 35 | 9/15 | 18% | 74% | 95% | 59% | boss |  |
| 91 | easy | 19 | 7/11 | 7% | 89% | 90% | 85% | patch |  |
| 92 | normal | 31 | 12/16 | 17% | 75% | 98% | 82% | lock, patch |  |
| 93 | normal | 23 | 7/11 | 23% | 77% | 96% | 78% | patch |  |
| 94 | normal | 24 | 7/11 | 26% | 75% | 86% | 74% | lock |  |
| 95 | hard | 14 | 6/9 | 5% | 52% | 75% | 69% | box, burr |  |
| 96 | normal | 23 | 7/12 | 33% | 75% | 91% | 50% | box |  |
| 97 | normal | 34 | 12/20 | 44% | 75% | 91% | 70% | box | mixed 1.3 times a game |
| 98 | normal | 34 | 12/18 | 8% | 75% | 98% | 74% | stone, patch |  |
| 99 | hard | 30 | 7/13 | 8% | 53% | 81% | 75% | box, stone, patch |  |
| 100 | boss | 35 | 8/15 | 25% | 72% | 91% | 58% | boss |  |
| 101 | easy | 15 | 6/9 | 13% | 90% | 94% | 88% | patch |  |
| 102 | normal | 31 | 11/16 | 23% | 76% | 99% | 87% | lock, patch | early: 87% done at half the moves |
| 103 | normal | 24 | 9/13 | 13% | 75% | 95% | 83% | patch |  |
| 104 | normal | 21 | 9/14 | 28% | 78% | 89% | 75% | lock |  |
| 105 | hard | 17 | 7/10 | 12% | 52% | 73% | 50% | box |  |
| 106 | normal | 28 | 8/13 | 31% | 76% | 94% | 70% | box, lock |  |
| 107 | normal | 18 | 7/10 | 8% | 80% | 95% | 75% | box |  |
| 108 | normal | 34 | 13/19 | 16% | 76% | 93% | 90% | patch | early: 90% done at half the moves |
| 109 | hard | 23 | 6/11 | 12% | 51% | 74% | 63% | box, stone, patch |  |
| 110 | boss | 34 | 7/12 | 30% | 75% | 95% | 57% | boss |  |
| 111 | easy | 20 | 9/12 | 16% | 89% | 99% | 90% | patch |  |
| 112 | normal | 40 | 13/22 | 18% | 67% | 99% | 69% | lock, patch | too hard: 67% at 40 moves |
| 113 | normal | 23 | 8/11 | 16% | 78% | 94% | 83% | patch |  |
| 114 | normal | 20 | 6/9 | 13% | 75% | 91% | 73% | lock |  |
| 115 | hard | 15 | 7/10 | 8% | 50% | 76% | 71% | box, burr |  |
| 116 | normal | 23 | 7/12 | 32% | 75% | 89% | 50% | box |  |
| 117 | normal | 33 | 12/17 | 48% | 75% | 89% | 70% | box | mixed 1.2 times a game |
| 118 | normal | 28 | 9/13 | 8% | 77% | 93% | 83% | stone, patch |  |
| 119 | hard | 35 | 10/15 | 8% | 52% | 85% | 71% | box, stone, patch |  |
| 120 | boss | 38 | 9/14 | 22% | 74% | 88% | 59% | patch, boss |  |

12 of 120 flagged.
