import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export type Issue = {
  number: number;
  title: string;
  url: string;
  createdAt: string;
  body: string;
  author: { login: string };
  labels?: { name: string }[];
};

export type Decode = { tokS: number; cyclesS: number | null; tokCycle: number | null; draft: number | null };

export type Report = {
  issue: number;
  url: string;
  author: string;
  createdAt: string;
  bench: number;
  chip: string;
  gpuCores: number;
  memoryGB: number;
  battery: boolean;
  lowPower: boolean;
  runtime: string;
  model: string;
  context: string | null;
  prefill1K: number | null;
  prefill8K: number | null;
  code: Decode | null;
  prose: Decode | null;
  throttled: boolean;
};

const number = (text: string) => Number(text.replace(/,/g, ""));

function line(report: string, label: string) {
  return report.split("\n").find(l => l.startsWith(`${label}:`))?.slice(label.length + 1).trim() ?? null;
}

function speed(report: string, label: string) {
  const match = report.match(new RegExp(`^${label}\\s+([\\d.]+) tok/s`, "m"));
  return match ? number(match[1]) : null;
}

function decode(report: string, label: string): Decode | null {
  const match = report.match(new RegExp(`^${label}\\s+([\\d.]+) tok/s\\s+(?:= ([\\d.]+) cycles/s × ([\\d.]+) tok/cycle|draft\\s+(\\d+)%)?`, "m"));
  if (!match) return null;
  return {
    tokS: number(match[1]),
    cyclesS: match[2] ? number(match[2]) : null,
    tokCycle: match[3] ? number(match[3]) : null,
    draft: match[4] ? number(match[4]) : null,
  };
}

export function parseReport(issue: Issue): Report | null {
  const block = issue.body.match(/```text\r?\n([\s\S]*?)```/);
  if (!block) return null;
  const report = block[1].replace(/\r/g, "");
  const header = report.match(/^pi-splash-server [\d.]+, bench v(\d+)$/m);
  const mac = line(report, "Mac")?.match(/^(Apple M\d(?: Pro| Max| Ultra)?), (\d+)-core GPU, (\d+) GB, macOS [\d.]+, (on AC|on battery)(, Low Power Mode (?:on|off))?$/);
  const runtime = line(report, "Runtime")?.match(/^(splash(?:-m1)? [\w.-]+)$/);
  const model = line(report, "Model")?.match(/^([\w.@/:-]+?)(?: @[0-9a-f]{7,40})?(?:, ([\d,]+K?) context)?$/);
  if (!header || !mac || !runtime || !model) return null;
  return {
    issue: issue.number,
    url: issue.url,
    author: issue.author.login,
    createdAt: issue.createdAt,
    bench: number(header[1]),
    chip: mac[1].replace(/^Apple /, ""),
    gpuCores: number(mac[2]),
    memoryGB: number(mac[3]),
    battery: mac[4] === "on battery",
    lowPower: mac[5] === ", Low Power Mode on",
    runtime: runtime[1],
    model: model[1],
    context: model[2] ?? null,
    prefill1K: speed(report, "Prefill 1K"),
    prefill8K: speed(report, "Prefill 8K"),
    code: decode(report, "Decode code"),
    prose: decode(report, "Decode prose"),
    throttled: /may be throttling/.test(report),
  };
}

export function latest(reports: Report[]) {
  const byKey = new Map<string, Report>();
  for (const r of reports) {
    const key = [r.author, r.chip, r.gpuCores, r.memoryGB, r.model, r.runtime].join("|");
    const kept = byKey.get(key);
    if (!kept || r.createdAt > kept.createdAt) byKey.set(key, r);
  }
  return [...byKey.values()];
}

const fixed = (n: number | null, digits = 1) => n == null ? "-" : n.toFixed(digits);

function decodeCell(d: Decode | null) {
  if (!d) return "-";
  if (d.cyclesS != null && d.tokCycle != null) return `${fixed(d.tokS)} = ${fixed(d.cyclesS)} × ${d.tokCycle.toFixed(2)}`;
  if (d.draft != null) return `${fixed(d.tokS)} (draft ${d.draft}%)`;
  return fixed(d.tokS);
}

function notes(r: Report) {
  return [r.battery && "on battery", r.lowPower && "Low Power Mode", r.throttled && "throttling"].filter(Boolean).join(", ") || "";
}

const macOrder = (r: Report) => [r.chip, String(1000 - r.gpuCores).padStart(4, "0"), String(1000 - r.memoryGB).padStart(4, "0")].join(" ");

const macKey = (r: Report) => `${r.chip} ${r.gpuCores} ${r.memoryGB}`;

function row(r: Report) {
  return `| ${r.chip}, ${r.gpuCores}-core GPU, ${r.memoryGB} GB | ${r.runtime} | ${r.context ?? "-"} | ${fixed(r.prefill1K)} | ${fixed(r.prefill8K)} | ${decodeCell(r.code)} | ${decodeCell(r.prose)} | ${notes(r)} | [#${r.issue}](${r.url}) by ${r.author}, bench v${r.bench} |`;
}

const tableHead = ["| Mac | Runtime | Context | Prefill 1K | Prefill 8K | Decode code | Decode prose | Notes | Report |", "| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |"];

export function render(issues: Issue[]) {
  const usable = issues.filter(i => !i.labels?.some(l => l.name === "rejected"));
  const reports = latest(usable.map(parseReport).filter((r): r is Report => r != null));
  const models = new Map<string, Report[]>();
  for (const r of reports) models.set(r.model, [...(models.get(r.model) ?? []), r]);
  const spread = (rows: Report[]) => new Set(rows.map(macKey)).size;
  const newest = (rows: Report[]) => rows.reduce((a, r) => r.createdAt > a ? r.createdAt : a, "");
  const ordered = [...models.entries()].sort((a, b) => spread(b[1]) - spread(a[1]) || newest(b[1]).localeCompare(newest(a[1])));
  const macs = new Set(reports.map(macKey));
  const out = [
    "<!-- Written by .github/workflows/bench-results.yml from issues labeled bench: do not edit by hand. -->",
    "",
    "# Bench results",
    "",
    `\`/splash bench\` on people's Macs: ${macs.size} Mac${macs.size === 1 ? "" : "s"}, ${models.size} model${models.size === 1 ? "" : "s"}. Each table shows the newest report for each Mac and model; reports on earlier runtime versions are folded below it.`,
    "Add yours: `/splash bench`, then `/splash bench share` opens a prefilled issue, and this page updates when it is posted.",
    "",
    "Prefill in prompt tokens per second, decode in tokens per second at temperature 0 with thinking off.",
    "With a draft model decode reads `tok/s = cycles/s × tok/cycle`: the first moves with the engine, the second with how well the draft guesses.",
    "Different macOS versions, server flags and bench versions are not the same test: open the report for the details.",
  ];
  for (const [model, rows] of ordered) {
    rows.sort((a, b) => macOrder(a).localeCompare(macOrder(b)) || b.createdAt.localeCompare(a.createdAt));
    const seen = new Set<string>();
    const current: Report[] = [];
    const earlier: Report[] = [];
    for (const r of rows) {
      const key = `${r.author}|${macKey(r)}`;
      (seen.has(key) ? earlier : current).push(r);
      seen.add(key);
    }
    out.push("", `## ${model}`, "", ...tableHead, ...current.map(row));
    if (earlier.length) out.push("", `<details><summary>Earlier runtime versions (${earlier.length})</summary>`, "", ...tableHead, ...earlier.map(row), "", "</details>");
  }
  return out.join("\n") + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(render(JSON.parse(readFileSync(process.argv[2], "utf8"))));
}
