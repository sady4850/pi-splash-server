import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReport, render, type Issue } from "../tools/bench-results.ts";

const v5 = (runtime: string, code: string) => `pi-splash-server 0.1.23, bench v5
Mac:                  Apple M1 Pro, 16-core GPU, 32 GB, macOS 27.2.1, on AC, Low Power Mode off
Runtime:              ${runtime}
Model:                unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS, 715,936 context
Draft:                RadixArk/Qwen4-35B-A3B-Dflash2 @cb9d9b2

Prefill 1K    480.7 tok/s   TTFT  2.10 s   1008 tok, 3 runs: 472.5-487.1
Prefill 8K    442.8 tok/s   TTFT 18.47 s   8179 tok, 3 runs: 431.1-443.1
Replay 8K                   TTFT  0.24 s   8160 of 8179 tok cached
Decode code    ${code} tok/s   = 14.8 cycles/s × 5.80 tok/cycle   256 tok, 3 runs: 84.5-89.4
Decode prose   46.1 tok/s   = 17.0 cycles/s × 2.71 tok/cycle   256 tok, 3 runs: 45.3-47.0
Check 1K      476.7 tok/s   TTFT  2.12 s   1009 tok, 1% slower than Prefill 1K

Memory: swap 3.0 -> 2.7 GB, free 25% -> 47%. Took 1 min 44 s.
`;

const v1 = `pi-splash-server 0.1.3, bench v1
Mac:     Apple M1 Pro, 16-core GPU, 32 GB, macOS 27.2.1, on battery, Low Power Mode off
Runtime: splash-m1 1.7.3-m1
Model:   mlx-community/Qwen3.8-27B-GPTQ-4bit, 64K context
Flags:   --language-only --max-context 64K --max-memory 21G

Prefill 1K    147.6 tok/s   TTFT    6.85 s   1011 tok, 3 runs: 145.9-147.6
Prefill 8K    163.7 tok/s   TTFT   49.98 s   8182 tok
Decode code    39.7 tok/s   draft      77%   256 tok, 3 runs: 38.7-40.8
Decode prose   22.3 tok/s   draft      37%   256 tok, 3 runs: 22.0-22.6
`;

const issue = (number: number, report: string, extra: Partial<Issue> = {}): Issue => ({
  number,
  title: "Bench: test",
  url: `https://github.com/sady4850/pi-splash-server/issues/${number}`,
  createdAt: `2026-12-0${number}T00:00:00Z`,
  body: `### Report\n\n\`\`\`text\n${report}\`\`\`\n`,
  author: { login: "someone" },
  ...extra,
});

test("bench results parse v5 and v1 reports", () => {
  const r5 = parseReport(issue(1, v5("splash-m1 1.7.8-m1", "85.7")));
  assert.equal(r5?.chip, "M1 Pro");
  assert.equal(r5?.gpuCores, 16);
  assert.equal(r5?.memoryGB, 32);
  assert.equal(r5?.model, "unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS");
  assert.equal(r5?.context, "715,936");
  assert.deepEqual(r5?.code, { tokS: 85.7, cyclesS: 14.8, tokCycle: 5.8, draft: null });
  assert.equal(r5?.battery, false);
  const pinned = parseReport(issue(3, v5("splash-m1 1.7.8-m1", "93.3").replace("UD-IQ4_XS, 715,936", "UD-IQ4_XS @85a5118, 715,936")));
  assert.equal(pinned?.model, "unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS");
  assert.equal(pinned?.context, "715,936");
  const r1 = parseReport(issue(2, v1));
  assert.equal(r1?.bench, 1);
  assert.equal(r1?.battery, true);
  assert.deepEqual(r1?.prose, { tokS: 22.3, cyclesS: null, tokCycle: null, draft: 37 });
});

test("bench results refuse reports that do not match the format", () => {
  assert.equal(parseReport(issue(1, "no report")), null);
  assert.equal(parseReport({ ...issue(1, ""), body: "plain text" }), null);
  assert.equal(parseReport(issue(1, v5("splash-m1 1.7.8-m1", "85.7").replace("unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS", "[x](javascript:alert(1))"))), null);
  assert.equal(parseReport(issue(1, v5("splash-m1 1.7.8-m1 | evil", "85.7"))), null);
});

test("bench results keep the newest report per Mac and fold earlier runtimes", () => {
  const page = render([
    issue(1, v5("splash-m1 1.7.7-m1", "89.1")),
    issue(2, v5("splash-m1 1.7.8-m1", "85.7")),
    issue(3, v5("splash-m1 1.7.8-m1", "70.0")),
    issue(4, v5("splash-m1 1.7.9-m1", "99.9"), { labels: [{ name: "rejected" }] }),
    issue(5, v1),
    issue(0, v5("splash-m1 1.7.7-m1", "143.1").replace("Apple M1 Pro, 16-core GPU, 32 GB", "Apple M1 Max, 32-core GPU, 64 GB")),
  ]);
  assert.match(page, /2 Macs, 2 models/);
  const [current, earlier] = page.split("<details>");
  assert.match(current, /splash-m1 1\.7\.8-m1 .*70\.0 = 14\.8 × 5\.80/);
  assert.doesNotMatch(current, /85\.7|99\.9/);
  assert.ok(current.indexOf("M1 Max") < current.indexOf("M1 Pro"));
  assert.match(earlier, /splash-m1 1\.7\.7-m1 .*89\.1/);
  assert.match(page, /39\.7 \(draft 77%\).*on battery/);
  assert.ok(page.indexOf("Qwen4-35B-A3B") < page.indexOf("Qwen3.8-27B-GPTQ-4bit"));
});
