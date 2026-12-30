import { Transform } from "node:stream";
import { relative, sep } from "node:path";

const RESULT_LABELS = {
  "test:pass": "PASS",
  "test:fail": "FAIL",
  "test:skip": "SKIP",
  "test:todo": "TODO",
};

const REQUIRED_PASS_PERCENT = 100;
const COLOR_CODES = {
  green: "\u001b[32m",
  red: "\u001b[31m",
  yellow: "\u001b[33m",
};
const COLOR_ENABLED = !process.env.NO_COLOR &&
  process.env.FORCE_COLOR !== "0" &&
  (Boolean(process.stdout.isTTY) || Boolean(process.env.FORCE_COLOR));

function colorize(value, color) {
  return COLOR_ENABLED && color
    ? `${COLOR_CODES[color]}${value}\u001b[0m`
    : value;
}

function formatFile(file) {
  return relative(process.cwd(), file).split(sep).join("/");
}

function percentage(value, total) {
  return total === 0 ? "0.0%" : `${((value / total) * 100).toFixed(1)}%`;
}

function summarize(file, counts) {
  const passed = counts.passed ?? 0;
  const failed = counts.failed ?? 0;
  const notRun = (counts.skipped ?? 0) + (counts.todo ?? 0) + (counts.cancelled ?? 0);
  const total = Math.max(counts.tests ?? 0, passed + failed + notRun);
  const passPercent = total === 0 ? 0 : (passed / total) * 100;

  return {
    file,
    total,
    passed,
    failed,
    notRun,
    passPercent: percentage(passed, total),
    failPercent: percentage(failed, total),
    gate: passPercent >= REQUIRED_PASS_PERCENT ? "PASS" : "FAIL",
    uncoveredBranches: "—",
  };
}

function renderTable(columns, rows) {
  const widths = columns.map((column) =>
    Math.max(column.heading.length, ...rows.map((row) => column.value(row).length))
  );
  const separator = `+${widths.map((width) => "-".repeat(width + 2)).join("+")}+`;
  const line = (values, row) => `| ${values.map((value, index) => {
    const padded = value.padEnd(widths[index]);
    return colorize(padded, row ? columns[index].color?.(row) : undefined);
  }).join(" | ")} |`;
  const output = [separator, line(columns.map((column) => column.heading)), separator];

  for (const row of rows) {
    output.push(line(columns.map((column) => column.value(row)), row));
  }
  output.push(separator);
  return output.join("\n");
}

function resultTone(row, status) {
  if (status === "passed") return "green";
  if (status === "failed") return row.failed > 0 ? "red" : "green";
  if (status === "notRun") return row.notRun > 0 ? "yellow" : undefined;
  if (status === "passPercent" || status === "gate") return row.gate === "PASS" ? "green" : "red";
  if (status === "failPercent") return row.failed > 0 ? "red" : "green";
  return undefined;
}

const TEST_COLUMNS = [
  { heading: "Test file", value: (row) => row.file },
  { heading: "Tests", value: (row) => String(row.total) },
  { heading: "Passed", value: (row) => String(row.passed), color: (row) => row.passed > 0 ? resultTone(row, "passed") : undefined },
  { heading: "Failed", value: (row) => String(row.failed), color: (row) => resultTone(row, "failed") },
  { heading: "Not run", value: (row) => String(row.notRun), color: (row) => resultTone(row, "notRun") },
  { heading: "Pass %", value: (row) => row.passPercent, color: (row) => resultTone(row, "passPercent") },
  { heading: "Fail %", value: (row) => row.failPercent, color: (row) => resultTone(row, "failPercent") },
  { heading: "Required", value: () => `${REQUIRED_PASS_PERCENT}%` },
  { heading: "Status", value: (row) => row.gate, color: (row) => resultTone(row, "gate") },
  { heading: "Uncovered branches", value: (row) => row.uncoveredBranches, color: (row) => row.uncoveredBranchesTone },
];

function formatRanges(values) {
  const sorted = [...new Set(values)].sort((left, right) => left - right);
  if (sorted.length === 0) return "none";

  const ranges = [];
  let start = sorted[0];
  let end = start;
  for (const value of sorted.slice(1)) {
    if (value === end + 1) {
      end = value;
      continue;
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    start = end = value;
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(", ");
}

function displayTestFile(file) {
  return file.split("/").at(-1);
}

const reporter = new Transform({
  writableObjectMode: true,
  transform(event, encoding, callback) {
    if (event.type === "test:stdout" || event.type === "test:stderr") {
      const destination = event.type === "test:stderr" ? process.stderr : process.stdout;
      destination.write(event.data.message);
    }

    if (event.type === "test:coverage") {
      this.coverageFiles = event.data.summary.files;
    }

    if (event.type === "test:summary" && event.data.file) {
      this.fileSummaries ??= new Map();
      this.fileSummaries.set(formatFile(event.data.file), event.data.counts);
    }

    if (RESULT_LABELS[event.type] && event.data.file) {
      const data = event.data;
      const file = formatFile(data.file);
      this.fileResults ??= new Map();
      this.fileResults.set(file, this.fileResults.get(file) ?? []);

      const kind = data.details?.type ?? data.type ?? "test";
      const fileName = data.file.split(/[\\/]/).at(-1);
      const isFileWrapper = kind === "test" &&
        data.nesting === 0 &&
        fileName &&
        data.name.endsWith(fileName);

      if (kind === "test" && !isFileWrapper) {
        this.fileResults.get(file).push(RESULT_LABELS[event.type]);
      }

      if (event.type === "test:fail" && !isFileWrapper) {
        this.failures ??= [];
        this.failures.push({
          file,
          name: data.name,
          error: data.details?.error,
        });
      }
    }

    callback();
  },
  flush(callback) {
    const fileNames = [...new Set([
      ...(this.fileSummaries?.keys() ?? []),
      ...(this.fileResults?.keys() ?? []),
    ])].sort();
    const rows = fileNames.map((file) => {
      const summary = this.fileSummaries?.get(file);
      const results = this.fileResults?.get(file) ?? [];
      const counts = summary ?? {
        tests: results.length,
        passed: results.filter((result) => result === "PASS").length,
        failed: results.filter((result) => result === "FAIL").length,
        skipped: results.filter((result) => result === "SKIP").length,
        todo: results.filter((result) => result === "TODO").length,
      };
      const row = summarize(file, counts);
      row.testPath = file;
      row.file = displayTestFile(file);
      return row;
    });

    const totalCounts = rows.reduce((total, row) => ({
      tests: total.tests + row.total,
      passed: total.passed + row.passed,
      failed: total.failed + row.failed,
      skipped: total.skipped + row.notRun,
    }), { tests: 0, passed: 0, failed: 0, skipped: 0 });
    const total = summarize("TOTAL", totalCounts);
    total.uncoveredBranches = "—";
    total.uncoveredBranchesTone = undefined;

    const unmatchedGaps = [];
    for (const source of this.coverageFiles ?? []) {
      const branches = source.branches
        .filter((branch) => branch.count === 0)
        .map((branch) => branch.line);
      if (!branches.length) continue;

      const sourceName = formatFile(source.path).split("/").at(-1);
      const expectedTestName = sourceName.replace(/\.[^.]+$/, ".test.js");
      const testRow = rows.find((row) => row.testPath === `tests/${expectedTestName}`)
        ?? rows.find((row) => row.file === expectedTestName);

      if (testRow) {
        testRow.uncoveredBranches = formatRanges(branches);
        testRow.uncoveredBranchesTone = "yellow";
      } else {
        unmatchedGaps.push(`${sourceName}: ${formatRanges(branches)}`);
      }
    }

    if (unmatchedGaps.length) {
      total.uncoveredBranches = unmatchedGaps.join("; ");
      total.uncoveredBranchesTone = "yellow";
    }
    rows.push(total);
    this.push(`${renderTable(TEST_COLUMNS, rows)}\n`);
    this.push(`Required pass rate: ${REQUIRED_PASS_PERCENT}% | Overall: ${total.passPercent} | Status: ${total.gate}\n`);

    if (total.gate !== "PASS" || rows.some((row) => row.gate !== "PASS")) process.exitCode = 1;
    for (const failure of this.failures ?? []) {
      this.push(`\nFailure in ${failure.file}: ${failure.name}\n${failure.error?.stack ?? failure.error?.message ?? "No error details provided."}\n`);
    }

    callback();
  },
});

export default reporter;
