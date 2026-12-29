<!-- Written by .github/workflows/bench-results.yml from issues labeled bench: do not edit by hand. -->

# Bench results

`/splash bench` on people's Macs: 2 Macs, 4 models. Each table shows the newest report for each Mac and model; reports on earlier runtime versions are folded below it.
Add yours: `/splash bench`, then `/splash bench share` opens a prefilled issue, and this page updates when it is posted.

Prefill in prompt tokens per second, decode in tokens per second at temperature 0 with thinking off.
With a draft model decode reads `tok/s = cycles/s × tok/cycle`: the first moves with the engine, the second with how well the draft guesses.
Different macOS versions, server flags and bench versions are not the same test: open the report for the details.

## unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Max, 32-core GPU, 64 GB | splash-m1 1.7.7-m1 | 715,936 | 946.2 | 873.6 | 143.1 = 24.6 × 5.82 | 76.9 = 25.9 × 2.97 |  | [#16](https://github.com/sady4850/pi-splash-server/issues/16) by enryold, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.9.3-m1 | 715,936 | 590.0 | 583.5 | 104.3 = 17.1 × 6.10 | 51.0 = 18.3 × 2.78 |  | [#25](https://github.com/sady4850/pi-splash-server/issues/25) by sady4850, bench v5 |

<details><summary>Earlier runtime versions (7)</summary>

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.9.2-m1 | 715,936 | 596.9 | 583.8 | 114.6 = 19.2 × 5.95 | 56.4 = 20.1 × 2.80 |  | [#24](https://github.com/sady4850/pi-splash-server/issues/24) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.9.1-m1 | 715,936 | 566.6 | 550.8 | 112.9 = 18.5 × 6.10 | 58.0 = 19.7 × 2.94 |  | [#23](https://github.com/sady4850/pi-splash-server/issues/23) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.8.2-m1.1 | 715,936 | 554.5 | 527.5 | 107.0 = 17.6 × 6.10 | 51.0 = 19.2 × 2.66 |  | [#22](https://github.com/sady4850/pi-splash-server/issues/22) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.8.2-m1 | 715,936 | 496.9 | 481.3 | 104.6 = 17.2 × 6.10 | 52.8 = 18.4 × 2.87 |  | [#21](https://github.com/sady4850/pi-splash-server/issues/21) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.8.0-m1 | 715,936 | 496.4 | 453.8 | 98.4 = 15.8 × 6.24 | 50.4 = 17.5 × 2.88 |  | [#20](https://github.com/sady4850/pi-splash-server/issues/20) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.8-m1 | 715,936 | 486.5 | 428.2 | 93.3 = 15.3 × 6.10 | 46.1 = 16.8 × 2.75 |  | [#18](https://github.com/sady4850/pi-splash-server/issues/18) by sady4850, bench v5 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.7-m1 | 715,936 | 489.0 | 446.7 | 89.1 = 15.3 × 5.82 | 48.6 = 17.0 × 2.87 |  | [#15](https://github.com/sady4850/pi-splash-server/issues/15) by sady4850, bench v5 |

</details>

## mlx-community/Qwen3.8-27B-4bit

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.5-m1 | 98,289 | 153.7 | 162.3 | 39.9 = 6.2 × 6.40 | 20.9 = 6.3 × 3.32 |  | [#14](https://github.com/sady4850/pi-splash-server/issues/14) by sady4850, bench v5 |

<details><summary>Earlier runtime versions (2)</summary>

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.4-m1 | 90,097 | 151.8 | 153.4 | 38.8 = 6.2 × 6.24 | 21.3 = 6.2 × 3.41 |  | [#8](https://github.com/sady4850/pi-splash-server/issues/8) by sady4850, bench v2 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.3-m1.1 | 90,097 | 150.9 | 158.0 | 38.3 = 6.2 × 6.22 | 21.3 = 6.2 × 3.41 |  | [#6](https://github.com/sady4850/pi-splash-server/issues/6) by sady4850, bench v2 |

</details>

## mlx-community/Qwen3.8-27B-GPTQ-4bit

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.5-m1 | 98,289 | 154.0 | 160.9 | 38.5 = 6.2 × 6.22 | 22.7 = 6.3 × 3.59 | throttling | [#13](https://github.com/sady4850/pi-splash-server/issues/13) by sady4850, bench v5 |

<details><summary>Earlier runtime versions (3)</summary>

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.4-m1 | 90,097 | 151.0 | 150.4 | 39.7 = 6.0 × 6.56 | 22.2 = 6.3 × 3.54 |  | [#7](https://github.com/sady4850/pi-splash-server/issues/7) by sady4850, bench v2 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.3-m1.1 | 90,097 | 151.9 | 153.1 | 39.4 = 6.2 × 6.38 | 22.5 = 6.3 × 3.59 |  | [#5](https://github.com/sady4850/pi-splash-server/issues/5) by sady4850, bench v2 |
| M1 Pro, 16-core GPU, 32 GB | splash-m1 1.7.3-m1 | 64K | 147.6 | 163.7 | 39.7 (draft 77%) | 22.3 (draft 37%) | on battery | [#2](https://github.com/sady4850/pi-splash-server/issues/2) by sady4850, bench v1 |

</details>

## ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF:Q2_0

| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| M1 Max, 32-core GPU, 64 GB | splash-m1 1.7.5-m1 | 128K | 448.4 | 441.3 | 86.7 = 14.6 × 5.95 | 47.0 = 14.9 × 3.15 |  | [#12](https://github.com/sady4850/pi-splash-server/issues/12) by enryold, bench v5 |
