# pi-splash-server

Run a local [Splash](https://github.com/incoai/splash) server from inside
[Pi](https://pi.dev) or [omp](#omp), with the model and flags picked for your
Mac. On M1/M2 it drives [splash-m1](https://github.com/paperniuk/splash), on
M3 and newer official Splash.

![/splash start in Pi on an M1 Pro: pick a quant, the server loads in the background, the session switches to it](https://raw.githubusercontent.com/sady4850/pi-splash-server/main/media/demo.gif)

Splash itself already writes a Pi provider (`splash-m1 pi`), but the server has
to be started by hand with flags you have to know. This package starts it in
the background, shows download and load progress in Pi's status bar, and
switches the session to it when it is ready.

<details>
<summary>Against plain mlx-lm: 2.6x decode, all ten Pi tasks in 329 s instead of 1,057 s</summary>

Ten Pi tasks over a small repository (explain it, find a script, edit the
README, new sessions, `-c` follow-ups, server restarts), one run each, on an
M1 Pro 32 GB with the same weights, `mlx-community/Qwen3.8-27B-GPTQ-4bit`,
thinking on. Splash is splash-m1 1.7.3-m1 started by this package, with its
DFlash2 draft; mlx-lm is `mlx_lm.server` 0.32.2 started the way
`@taoc/pi-mlx-models` starts it, with no draft. All answers were right on both.

| | Splash | mlx-lm |
|---|---|---|
| Decode | 24.5 tok/s | 9.3 tok/s |
| Prompt processing | 91-166 tok/s | 48-55 tok/s |
| All ten tasks, Pi wall time | 329 s | 1,057 s |
| First task on a cold server, start included | 125 s | 418 s |
| First token of a new session on a running server | 0.7-0.8 s | 0.6-1.0 s |
| Server start until the first token | ~62 s | ~35 s |

mlx-lm answers at once and loads the model on the first request; Splash loads,
warms up and checks its Neural Engine split before it says ready, then wins
from the first task on. The draft model is a large part of the decode gap and
exists only on the Splash side.

Other engines on the same Mac, with Qwen4-35B-A3B and one harness:
[mac-engine-bench](https://github.com/sady4850/mac-engine-bench).

</details>

## Requirements

- Apple silicon Mac. M1/M2 need macOS 26.4 or newer (splash-m1).
- The Splash runtime, `/splash install`:
  - M1/M2: after you confirm, it runs the official splash-m1 installer of the
    latest release (`install-m1.sh` from paperniuk/splash) in the background,
    with progress in the status bar. The result is the same as installing by
    hand: `~/Library/Application Support/Splash-M1/<version>` and a
    `splash-m1` command in `/opt/homebrew/bin` or `~/.local/bin`, so the
    terminal and Pi share one install. By hand:
    `curl -fsSL https://github.com/paperniuk/splash/releases/latest/download/install-m1.sh | sh`
  - M3 and newer: it puts `brew install incoai/tap/splash` into Pi's editor as
    a `!!` shell line; you see it and press Enter.
- Disk for the model: 11-23 GB depending on the tier (weights plus a 3.9 GB
  draft model), and some more for Splash's SSD prompt cache (~25 GB free is
  comfortable).

## Install

```bash
pi install npm:pi-splash-server
```

Update with `pi update`. To try it without installing:
`pi -e npm:pi-splash-server`.

## Use

In Pi:

```text
/splash doctor         chip, memory, disk, runtime, recommended model and flags, what is left to download
/splash start [model]  start the recommended model, or any repo or repo:QUANT, in the background and switch to it
/splash                status and the next step
/splash use            switch to a Splash server started outside Pi
/splash bench [--long] measure speed and memory use on the running server
/splash bench share    open a prefilled GitHub issue with the last bench report
/splash bench compare  compare the last two bench reports (or two named JSON files)
/splash stop           stop the server
/splash log            last lines of the server log
/splash install        install the runtime (M1/M2 directly, M3+ via a brew line in the editor)
/splash update         same for a newer runtime release
```

While you type `/splash start`, Pi lists models with their size and download
status and marks the pick for your Mac. Type part of a name, like `q5` or
`iq3`, to filter. For Qwen3.8-27B picks, Pi compares quants in that family
using the bf16 closeness and decode speed measurements in
[quants.md](https://github.com/paperniuk/splash/blob/m1/docs/quants.md). If
Splash serves a different model, `/splash start <model>` asks before switching
to it. The recommended model uses the flags in your Mac's row below. Other
listed models use their own flags when specified. Any other model, listed or
not, starts with `--language-only` (no vision weights) and, if your row has
`--max-memory`, with that budget too. Splash fits as much context as
the budget holds (about 90K tokens on a 32 GB M1 Pro with either MLX 4-bit
model).

`start` and `use` switch the session to the Splash model; `/model` switches
back, the server keeps running. When files are missing, `start` says how much
it will download and how much disk is free, and asks first; the status bar
then shows what, how much and how fast. Loading takes about one to two
minutes; the first start also calibrates the Neural Engine on M1/M2. The
server outlives Pi, so the next Pi session finds it ready.

On M1/M2, `/splash update` refuses while a Splash server runs: the installer
replaces the files a running server loads from. Stop it, update, start again.
Only one install runs at a time, across Pi and omp sessions; the others show
its progress, and `/splash start` refuses until it is done.

## Measure your Mac

`/splash bench` measures prompt processing, cache reuse, decode speed and memory
use for any model started with `/splash start <repo or repo:QUANT>`. Close other
heavy apps, plug in, and allow about 4 minutes, or longer with `--long` for a
32K prompt if the context allows it.

Decode with a draft model shows as `38.5 tok/s = 17.6 cycles/s × 2.19
tok/cycle`: how many verify cycles the engine runs per second, times how many
tokens each cycle yields. The first moves with the engine, the second with how
well the draft guesses. Each decode test is one prompt, and at temperature 0 Splash does not
always repeat its text between server starts, so tok/cycle on one prompt can move by about
5% with no change in the engine; compare versions on many prompts before reading a small
change in it as real. The last test repeats the 1K prefill; if it runs 5% or
more slower than at the start, the report says the Mac may be throttling.

When the model's experts stream from the SSD (a MoE larger than memory, or
`--expert-memory`), each test also shows `experts read 2.34 GiB/run`: how
much of the model Splash read from the SSD during that request. More reads
usually mean slower and noisier runs.

To check an update, run `/splash bench` before and after it, then
`/splash bench compare`. Each test that ran more than once shows `within
noise` when the run ranges overlap and `better` or `worse` when they do not.

To share the result, run `/splash bench share`. It opens a
[bench report issue](https://github.com/sady4850/pi-splash-server/issues/new?template=bench.yml)
with the report filled in; nothing is sent until you press Submit. The report
has the chip, memory, macOS, runtime, model, server flags (paths and keys
removed) and the numbers. Posted reports are collected by Mac and model in
[RESULTS.md](RESULTS.md), which updates on its own.

## What it picks

`/splash start` with no model starts Qwen3.8-27B, the file chosen by memory:

| Memory | Model | Flags |
| --- | --- | --- |
| 64 GB+ | `unsloth/Qwen3.8-27B-GGUF:UD-Q5_K_S` | |
| 36 GB+ | `unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M` | |
| 32 GB | `mlx-community/Qwen3.8-27B-GPTQ-4bit` | `--language-only --max-memory 21G` |
| 24 GB | `ISTA-DASLab/Qwen3.8-27B-GSQ-RCO-GGUF:IQ3_S` | `--language-only` |
| 16 GB | `prism-ml/Ternary-Bonsai-2-27B-gguf:PQ2_0` | `--language-only` |

`/splash doctor` shows the evidence for each pick (measured on which Mac, or
not yet). The table lives in `data/recommendations.json`. Reports from
`/splash bench` on 16, 24 and 64 GB Macs are welcome.

`/splash start` also offers two MoE models, with their flags filled in:

| Model | Mac | Flags | Measured (prefill 1K / decode code / prose, tok/s) |
| --- | --- | --- | --- |
| `unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS` | 32 GB+ | `--language-only --max-memory 24G --max-context 715936` | M1 Pro 32 GB: 487 / 93 / 46; M1 Max 64 GB: 946 / 143 / 77 |
| `ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF:Q2_0` | 64 GB+ | `--weights auto --max-memory 36G --ple-memory 512M --state-format bf16 --max-context 128K` | M1 Max 64 GB: 448 / 87 / 47 |

Every report, by Mac and runtime version: [RESULTS.md](RESULTS.md).

- Qwen4-35B-A3B is a 32 GB download, 11 GB of it a table read from the SSD. At
  24G every expert stays in memory. The context is pinned because splash-m1
  1.7.8 raised the default to 1024K, and its larger cache reserve pushed part of
  the experts out of the 24G budget (prefill and prose decode 4-8% slower).
- Flash-Next is a 66 GB download; its experts stream from the SSD.

## Settings

All optional, in `~/.pi/agent/splash/config.json`:

| Key | Default | |
| --- | --- | --- |
| `port` | `8000` | Server port. The provider is `splash`, or `splash-<port>` on another port. |
| `model` | recommended | Model to start, e.g. `mlx-community/Qwen3.8-27B-GPTQ-4bit` or `repo:VARIANT` for GGUF. |
| `flags` | recommended | Extra `serve` flags, replacing the recommended ones. |
| `stopOnExit` | `false` | Stop the server when Pi exits. |
| `keepAwake` | `true` | Keep the Mac from idle sleep while the server runs (`caffeinate -i`). |
| `launcher` | on PATH | Path to `splash-m1` or `splash`. |

## omp

The extension also loads in [omp](https://github.com/can1357/oh-my-pi):
`omp plugin install pi-splash-server`. If your omp config already has a
provider named `splash`, rename it: the extension registers its own `splash`.

## License

MIT
