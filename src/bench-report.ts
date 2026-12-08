import type { BenchRequest, BenchResult } from "./bench.ts";

export function stats(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return { median, min: sorted[0], max: sorted[sorted.length - 1] };
}

function present(values: (number | null | undefined)[]) {
  return values.filter((v): v is number => v != null && Number.isFinite(v));
}

function median(values: (number | null | undefined)[]) {
  return stats(present(values))?.median ?? null;
}

const fixed = (n: number | null, digits: number) => n == null ? "-" : n.toFixed(digits);

function spread(values: (number | null | undefined)[], digits: number) {
  const numbers = present(values);
  const range = stats(numbers);
  if (numbers.length < 2 || !range) return "";
  return `${numbers.length} runs: ${range.min.toFixed(digits)}-${range.max.toFixed(digits)}`;
}

const labels: Record<BenchRequest["test"], string> = {
  "warm-up": "Warm-up", "prefill 1K": "Prefill 1K", "prefill 8K": "Prefill 8K", "prefill 32K": "Prefill 32K",
  "replay 8K": "Replay 8K", code: "Decode code", prose: "Decode prose", "check 1K": "Check 1K",
};

function experts(runs: BenchRequest[]) {
  const gib = median(runs.map(r => r.expertReadBytes == null ? null : r.expertReadBytes / 2 ** 30));
  return gib == null ? "" : `experts read ${gib.toFixed(gib < 10 ? 2 : 1)} GiB/run`;
}

const decoding = (test: BenchRequest["test"]) => test === "code" || test === "prose";
const runsOf = (result: BenchResult, test: BenchRequest["test"]) => result.requests.filter(r => r.test === test);
const decodeSpeeds = (runs: BenchRequest[]) => runs.map(r => r.timings.predicted_per_second);

function perCycle(runs: BenchRequest[]) {
  if (!runs.length || runs.some(r => r.draftCycles == null || r.timings.draft_n_accepted == null
    || !(Number.isFinite(r.timings.predicted_per_second) && r.timings.predicted_per_second > 0))) return null;
  const tokens = runs.map(r => 1 + r.timings.draft_n_accepted / r.draftCycles!);
  return { tokens, cycles: runs.map((r, i) => r.timings.predicted_per_second / tokens[i]) };
}

export function drift(result: BenchResult) {
  const start = median(runsOf(result, "prefill 1K").map(r => r.timings.prompt_per_second));
  const end = median(runsOf(result, "check 1K").map(r => r.timings.prompt_per_second));
  return start && end != null ? end / start - 1 : null;
}

const percent = (change: number) => `${Math.round(Math.abs(change) * 100)}%`;

function row(test: BenchRequest["test"], runs: BenchRequest[], result: BenchResult): string[] {
  const label = labels[test];
  const tokens = (values: number[]) => `${Math.round(median(values) ?? 0)} tok`;
  if (decoding(test)) {
    const speed = decodeSpeeds(runs);
    const cycle = perCycle(runs);
    const accepted = median(runs.map(r => r.draftAcceptance));
    const middle = speed.length % 2 ? speed.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0])[(speed.length - 1) / 2][1] : null;
    const rate = (n: number | null) => fixed(n, n != null && n < 10 ? 2 : 1);
    const detail = cycle ? middle != null ? `= ${rate(cycle.cycles[middle])} cycles/s × ${fixed(cycle.tokens[middle], 2)} tok/cycle`
      : `≈ ${rate(median(cycle.cycles))} cycles/s × ${fixed(median(cycle.tokens), 2)} tok/cycle`
      : accepted == null ? "no draft" : `draft ${Math.round(accepted * 100)}%`;
    const tail = [tokens(runs.map(r => r.completionTokens)), spread(speed, 1), experts(runs)].filter(Boolean).join(", ");
    return [label, fixed(median(speed), 1), "tok/s", detail, tail];
  }
  const ttft = `${fixed(median(runs.map(r => r.ttftMs == null ? null : r.ttftMs / 1000)), 2)} s`;
  const prompt = tokens(runs.map(r => r.promptTokens));
  if (test === "replay 8K") {
    const cached = Math.round(median(runs.map(r => r.cachedTokens)) ?? 0);
    return [label, "", "", "TTFT", ttft, [`${cached} of ${prompt} cached`, experts(runs)].filter(Boolean).join(", ")];
  }
  const speed = runs.map(r => r.timings.prompt_per_second);
  const hits = runs.flatMap((r, i) => (r.cachedTokens ?? 0) > 0 ? [`#${i + 1}`] : []);
  const change = test === "check 1K" ? drift(result) : null;
  const against = change == null ? "" : `${percent(change)} ${change < 0 ? "slower" : "faster"} than Prefill 1K`;
  const tail = [prompt, spread(speed, 1), hits.length && `cache hit in run ${hits.join(", ")}`, experts(runs), against].filter(Boolean).join(", ");
  return [label, fixed(median(speed), 1), "tok/s", "TTFT", ttft, tail];
}

function align(rows: string[][], right: number[], gaps: string[], widths: number[]) {
  return rows.map(r => r.map((cell, c) => gaps[c] + (right.includes(c) ? cell.padStart(widths[c]) : cell.padEnd(widths[c])))
    .join("").trimEnd());
}

function table(rows: string[][]) {
  const prompt = rows.filter(r => r.length === 6);
  const decode = rows.filter(r => r.length === 5);
  const widths = (group: string[][]) => group.length ? group[0].map((_, c) => Math.max(...group.map(r => r[c].length))) : [];
  const [p, d] = [widths(prompt), widths(decode)];
  const shared = [0, 1, 2].map(c => Math.max(p[c] ?? 0, d[c] ?? 0));
  return rows.map(r => r.length === 6
    ? align([r], [1, 4], ["", "  ", " ", "   ", " ", "   "], [...shared, ...p.slice(3)])[0]
    : align([r], [1], ["", "  ", " ", "   ", "   "], [...shared, ...d.slice(3)])[0]);
}

export const THROTTLE = 0.05;

function throttleNote(result: BenchResult) {
  const change = drift(result);
  return change != null && change <= -THROTTLE
    ? `Check 1K ran ${percent(change)} slower than Prefill 1K at the start: the Mac may be throttling (heat or power). Let it cool, plug in, and run again before comparing.`
    : undefined;
}

function contextLabel(tokens: number) {
  return tokens % 1024 === 0 ? `${tokens / 1024}K` : tokens.toLocaleString("en-US");
}

function draftLabel(draft: BenchResult["environment"]["draft"], revisionLength?: number) {
  return draft ? draft.repo + (draft.revision ? ` @${draft.revision.slice(0, revisionLength)}` : "") : "none";
}

export function benchReport(result: BenchResult): string {
  const { environment: env, requests, before, after } = result;
  const mac = [
    env.chip, env.gpuCores && `${env.gpuCores}-core GPU`, `${env.memoryGB} GB`, `macOS ${env.macos}`,
    env.power && `on ${env.power}`, env.lowPower != null && `Low Power Mode ${env.lowPower ? "on" : "off"}`,
    env.thermalWarning && `thermal warning ${env.thermalWarning}`,
  ].filter(Boolean);
  const header: [string, string][] = [
    ["Mac:", mac.join(", ")],
    ["Runtime:", `${env.runtime} ${env.runtimeVersion ?? "unknown version"}`],
    ["Model:", `${env.model}${env.modelRevision ? ` @${env.modelRevision.slice(0, 7)}` : ""}, ${contextLabel(env.context)} context`],
  ];
  if (env.draft !== undefined) header.push(["Draft:", draftLabel(env.draft, 7)]);
  header.push([env.flagsSource === "start" ? "Flags:" : "Server process flags:", env.flags === null ? "unavailable" : env.flags || "(none)"]);
  const width = Math.max(...header.map(([key]) => key.length)) + 1;

  const tests = Array.from(new Set(requests.map(r => r.test)), test => row(test, requests.filter(r => r.test === test), result));
  const seconds = Math.round(result.durationMs / 1000);
  const memory = [];
  if (before.swapGB != null || after.swapGB != null) memory.push(`swap ${before.swapGB?.toFixed(1) ?? "?"} -> ${after.swapGB?.toFixed(1) ?? "?"} GB`);
  if (before.freePercent != null || after.freePercent != null) memory.push(`free ${before.freePercent ?? "?"}% -> ${after.freePercent ?? "?"}%`);

  return [
    `pi-splash-server ${env.packageVersion}, bench v${result.benchVersion}`,
    ...header.map(([key, value]) => key.padEnd(width) + value),
    "",
    ...(tests.length ? table(tests) : []),
    "",
    ...[result.note, throttleNote(result), result.error && `Stopped: ${result.error}`].filter(Boolean),
    `${memory.length ? `Memory: ${memory.join(", ")}. ` : ""}Took ${Math.floor(seconds / 60)} min ${seconds % 60} s.`,
  ].join("\n");
}

type Metric = { label: string; digits: number; lower?: boolean; values: (result: BenchResult) => number[]; when?: (a: BenchResult, b: BenchResult) => boolean };

function metrics(): Metric[] {
  const experts = (test: BenchRequest["test"]): Metric => ({
    label: "  experts GiB/run", digits: 2, lower: true,
    values: r => present(runsOf(r, test).map(x => x.expertReadBytes == null ? null : x.expertReadBytes / 2 ** 30)),
  });
  const prefill = (test: BenchRequest["test"]): Metric[] => [
    { label: `${labels[test]}, tok/s`, digits: 1, values: r => present(runsOf(r, test).map(x => x.timings.prompt_per_second)) },
    experts(test),
  ];
  const decode = (test: BenchRequest["test"]): Metric[] => [
    { label: `${labels[test]}, tok/s`, digits: 1, values: r => present(decodeSpeeds(runsOf(r, test))) },
    { label: "  cycles/s", digits: 2, values: r => perCycle(runsOf(r, test))?.cycles ?? [] },
    { label: "  tok/cycle", digits: 2, values: r => perCycle(runsOf(r, test))?.tokens ?? [] },
    { label: `${labels[test]}, draft %`, digits: 0, values: r => present(runsOf(r, test).map(x => x.draftAcceptance == null ? null : x.draftAcceptance * 100)),
      when: (a, b) => !perCycle(runsOf(a, test)) || !perCycle(runsOf(b, test)) },
    experts(test),
  ];
  return [
    ...prefill("prefill 1K"), ...prefill("prefill 8K"), ...prefill("prefill 32K"),
    { label: "Replay 8K, TTFT s", digits: 2, lower: true, values: r => present(runsOf(r, "replay 8K").map(x => x.ttftMs == null ? null : x.ttftMs / 1000)) },
    ...decode("code"), ...decode("prose"),
  ];
}

function verdict(a: number[], b: number[], lower?: boolean) {
  const runs = a.length === b.length ? "" : ` (${a.length} vs ${b.length} runs)`;
  if (a.length < 2 || b.length < 2) return "1 run, noise unknown" + runs;
  const [x, y] = [stats(a)!, stats(b)!];
  if (x.max >= y.min && y.max >= x.min) return "within noise" + runs;
  return ((y.median > x.median) !== !!lower ? "better" : "worse") + runs;
}

function changes(a: BenchResult, b: BenchResult) {
  const [x, y] = [a.environment, b.environment];
  const fields: [string, (e: typeof x) => unknown][] = [
    ["Mac", e => `${e.chip}${e.gpuCores ? ` ${e.gpuCores}-core GPU` : ""} ${e.memoryGB} GB`], ["macOS", e => e.macos],
    ["runtime", e => `${e.runtime} ${e.runtimeVersion ?? "?"}`], ["pi-splash-server", e => e.packageVersion ?? "?"],
    ["model", e => e.model], ["context", e => contextLabel(e.context)], ["flags", e => e.flags ?? "unavailable"],
    ["power", e => e.power ?? "?"], ["Low Power Mode", e => e.lowPower == null ? "?" : e.lowPower ? "on" : "off"],
    ["thermal warning", e => e.thermalWarning ?? "none"],
  ];
  if (x.draft !== undefined && y.draft !== undefined) fields.push(["draft", e => draftLabel(e.draft)]);
  if (x.modelRevision && y.modelRevision) fields.push(["model revision", e => e.modelRevision]);
  const diff = fields.flatMap(([name, get]) => get(x) === get(y) ? [] : [`${name} ${get(x) || "(none)"} -> ${get(y) || "(none)"}`]);
  if (a.benchVersion !== b.benchVersion) diff.push(`bench v${a.benchVersion} -> v${b.benchVersion} (different tests and order)`);
  const long = (r: BenchResult) => runsOf(r, "prefill 32K").length > 0;
  if (long(a) !== long(b)) diff.push(`32K prefill ${long(a) ? "ran" : "skipped"} -> ${long(b) ? "ran" : "skipped"}`);
  return diff;
}

export function isBenchResult(value: any): value is BenchResult {
  const env = value?.environment;
  return typeof value?.startedAt === "string" && typeof env?.chip === "string" && typeof env.model === "string"
    && Number.isFinite(env.context) && Array.isArray(value.requests)
    && value.requests.every((r: any) => typeof r?.test === "string" && typeof r.timings === "object" && r.timings !== null);
}

export function benchCompare(a: BenchResult, b: BenchResult): string {
  const when = (r: BenchResult) => `${r.startedAt.slice(0, 16).replace("T", " ")} UTC, ${r.environment.runtime} ${r.environment.runtimeVersion ?? "?"}`;
  const rows = [["", "A", "B", "change", ""]];
  for (const m of metrics()) {
    const [x, y] = [m.values(a), m.values(b)];
    if (!x.length || !y.length) continue;
    const [p, q] = [stats(x)!.median, stats(y)!.median];
    if (m.when && !m.when(a, b)) continue;
    const change = p > 0 ? q / p - 1 : null;
    const shown = change == null ? "n/a" : `${change >= 0 ? "+" : "-"}${percent(change)}`;
    rows.push([m.label, p.toFixed(m.digits), q.toFixed(m.digits), shown, verdict(x, y, m.lower)]);
  }
  const widths = rows[0].map((_, c) => Math.max(...rows.map(r => r[c].length)));
  const diff = changes(a, b);
  const notes = ([["A", a], ["B", b]] as const).flatMap(([name, r]) => {
    const change = drift(r);
    return [
      ...(change != null && change <= -THROTTLE ? [`${name}: Check 1K ran ${percent(change)} slower than at the start, so ${name} may be throttled.`] : []),
      ...(r.error ? [`${name} stopped early: ${r.error}`] : []),
    ];
  });
  return [
    `A: ${when(a)}`,
    `B: ${when(b)}`,
    diff.length ? `Changed: ${diff.join("; ")}`
      : a.environment.flags == null ? "Same Mac, runtime, model, power and tests (server flags not recorded)." : "Same Mac, runtime, model, flags, power and tests.",
    "",
    ...(rows.length > 1 ? align(rows, [1, 2, 3], ["", "  ", "  ", "  ", "   "], widths) : ["No tests in common."]),
    ...(notes.length ? ["", ...notes] : []),
    "",
    "within noise: the run ranges overlap. better/worse: they do not.",
  ].join("\n");
}

export const ISSUES_URL = "https://github.com/sady4850/pi-splash-server/issues/new";

export function shareUrl(result: BenchResult): string {
  const { chip, memoryGB, model } = result.environment;
  const params = new URLSearchParams({
    template: "bench.yml",
    title: `Bench: ${chip} ${memoryGB} GB, ${model.split("/").pop()}`,
    report: benchReport(result),
  });
  return `${ISSUES_URL}?${params}`;
}

export function splitArgs(text: string): string[] {
  return Array.from(text.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g), m => m[1] ?? m[2] ?? m[3]);
}
