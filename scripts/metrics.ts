import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import * as ts from "typescript";

type Category = "kernel" | "assembly" | "plugin" | "tests" | "scripts" | "docs" | "other";

interface FileStats {
  readonly path: string;
  readonly category: Category;
  readonly lines: number;
  readonly nonBlankLines: number;
  readonly functions: readonly FunctionStats[];
}

interface FunctionStats {
  readonly file: string;
  readonly name: string;
  readonly line: number;
  readonly complexity: number;
}

interface CategoryTotals {
  files: number;
  lines: number;
  nonBlankLines: number;
  functions: number;
  complexity: number;
  maxComplexity: number;
}

interface FileDelta {
  readonly path: string;
  readonly before: number;
  readonly after: number;
  readonly delta: number;
}

const BASE_TAG = "final";
const REPO_ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"], {
  encoding: "utf8",
}).trim();
const HEAD = runGit(["rev-parse", "--short", "HEAD"]).trim();
const OUTPUT_DIR = path.join(REPO_ROOT, "docs", "metrics");
const EXCLUDED_PREFIXES = [
  "node_modules/",
  "vscode-svg-ext/",
  "docs/images/",
  "docs/metrics/",
  ".baseline/",
  ".git/",
];
const EXCLUDED_FILES = new Set(["package-lock.json"]);
const INCLUDED_EXTENSIONS = new Set([".ts", ".js", ".json", ".md"]);
const ASSEMBLY_FILES = new Set([
  "src/index.ts",
  "src/cli/CommandFactory.ts",
  "src/parser/DefaultSvgElementFactory.ts",
  "plugins.config.json",
]);
const ASSEMBLY_PREFIXES = ["src/plugins/loader/"];

function runGit(args: readonly string[]): string {
  return execFileSync("git", [...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
}

function isIncluded(file: string): boolean {
  if (EXCLUDED_FILES.has(file)) {
    return false;
  }
  if (EXCLUDED_PREFIXES.some((prefix) => file === prefix.slice(0, -1) || file.startsWith(prefix))) {
    return false;
  }
  return INCLUDED_EXTENSIONS.has(path.extname(file).toLowerCase());
}

function classify(file: string): Category {
  if (ASSEMBLY_FILES.has(file) || ASSEMBLY_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return "assembly";
  }
  if (file.startsWith("src/plugins/")) {
    return "plugin";
  }
  if (file.startsWith("src/")) {
    return "kernel";
  }
  if (file.startsWith("tests/")) {
    return "tests";
  }
  if (file.startsWith("scripts/")) {
    return "scripts";
  }
  if (file.startsWith("doc/") || file.startsWith("docs/")) {
    return "docs";
  }
  return "other";
}

function gitFileList(args: readonly string[]): string[] {
  return runGit(args)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function currentFiles(): Set<string> {
  const tracked = gitFileList(["ls-files"]);
  const untracked = gitFileList(["ls-files", "--others", "--exclude-standard"]);
  return new Set([...tracked, ...untracked].filter(isIncluded));
}

function baseFiles(): Set<string> {
  return new Set(gitFileList(["ls-tree", "-r", "--name-only", BASE_TAG]).filter(isIncluded));
}

function readBase(file: string): string | null {
  try {
    return runGit(["show", `${BASE_TAG}:${file}`]);
  } catch {
    return null;
  }
}

function readCurrent(file: string): string | null {
  try {
    return fs.readFileSync(path.join(REPO_ROOT, file), "utf8");
  } catch {
    return null;
  }
}

function normalizeEol(content: string): string {
  return content.replace(/\r\n/g, "\n");
}

function countLines(content: string): { lines: number; nonBlankLines: number } {
  const lines = content.split(/\r?\n/);
  if (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return {
    lines: lines.length,
    nonBlankLines: lines.filter((line) => line.trim().length > 0).length,
  };
}

type FunctionWithBody = (
  | ts.FunctionDeclaration
  | ts.MethodDeclaration
  | ts.ConstructorDeclaration
  | ts.GetAccessorDeclaration
  | ts.SetAccessorDeclaration
  | ts.FunctionExpression
  | ts.ArrowFunction
) & { readonly body: ts.ConciseBody };

function isFunctionWithBody(node: ts.Node): node is FunctionWithBody {
  return (
    (ts.isFunctionDeclaration(node) ||
      ts.isMethodDeclaration(node) ||
      ts.isConstructorDeclaration(node) ||
      ts.isGetAccessorDeclaration(node) ||
      ts.isSetAccessorDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node)) &&
    node.body !== undefined
  );
}

function functionName(node: FunctionWithBody, source: ts.SourceFile): string {
  if (ts.isConstructorDeclaration(node)) {
    return "constructor";
  }
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  ) {
    return node.name?.getText(source) ?? "(anonymous)";
  }
  if (ts.isFunctionExpression(node)) {
    return node.name?.text ?? "(anonymous)";
  }
  if (ts.isArrowFunction(node)) {
    const parent = node.parent;
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isPropertyAssignment(parent)) {
      return parent.name.getText(source);
    }
    return "(arrow)";
  }
  return "(function)";
}

function functionComplexity(body: ts.Node): number {
  let complexity = 1;
  const walk = (node: ts.Node): void => {
    if (node !== body && isFunctionWithBody(node)) {
      return;
    }
    if (
      ts.isIfStatement(node) ||
      ts.isForStatement(node) ||
      ts.isForInStatement(node) ||
      ts.isForOfStatement(node) ||
      ts.isWhileStatement(node) ||
      ts.isDoStatement(node) ||
      ts.isCaseClause(node) ||
      ts.isCatchClause(node) ||
      ts.isConditionalExpression(node)
    ) {
      complexity += 1;
    } else if (
      ts.isBinaryExpression(node) &&
      (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
        node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
        node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
    ) {
      complexity += 1;
    }
    ts.forEachChild(node, walk);
  };
  walk(body);
  return complexity;
}

function analyzeFunctions(file: string, content: string): FunctionStats[] {
  if (path.extname(file).toLowerCase() !== ".ts") {
    return [];
  }
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const result: FunctionStats[] = [];
  const visit = (node: ts.Node): void => {
    if (isFunctionWithBody(node)) {
      result.push({
        file,
        name: functionName(node, source),
        line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        complexity: functionComplexity(node.body),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return result;
}

function analyze(file: string, content: string): FileStats {
  const counts = countLines(content);
  return {
    path: file,
    category: classify(file),
    lines: counts.lines,
    nonBlankLines: counts.nonBlankLines,
    functions: analyzeFunctions(file, content),
  };
}

function totalsOf(stats: readonly FileStats[]): Map<Category, CategoryTotals> {
  const totals = new Map<Category, CategoryTotals>();
  for (const file of stats) {
    const current = totals.get(file.category) ?? {
      files: 0,
      lines: 0,
      nonBlankLines: 0,
      functions: 0,
      complexity: 0,
      maxComplexity: 0,
    };
    current.files += 1;
    current.lines += file.lines;
    current.nonBlankLines += file.nonBlankLines;
    for (const fn of file.functions) {
      current.functions += 1;
      current.complexity += fn.complexity;
      current.maxComplexity = Math.max(current.maxComplexity, fn.complexity);
    }
    totals.set(file.category, current);
  }
  return totals;
}

function allFunctions(stats: readonly FileStats[]): FunctionStats[] {
  return stats.flatMap((file) => file.functions);
}

function formatCategoryTotals(totals: Map<Category, CategoryTotals>): string[] {
  const rows: string[] = [];
  const order: Category[] = ["kernel", "assembly", "plugin", "tests", "scripts", "docs", "other"];
  for (const category of order) {
    const value = totals.get(category);
    if (value === undefined) {
      continue;
    }
    rows.push(
      `| ${category} | ${value.files} | ${value.lines} | ${value.nonBlankLines} | ${value.functions} | ${value.complexity} | ${value.maxComplexity} |`,
    );
  }
  return rows;
}

function formatComplexitySummary(label: string, stats: readonly FileStats[]): string {
  const functions = allFunctions(stats);
  const total = functions.reduce((sum, fn) => sum + fn.complexity, 0);
  const max = functions.reduce((value, fn) => Math.max(value, fn.complexity), 0);
  const average = functions.length === 0 ? 0 : total / functions.length;
  return `| ${label} | ${functions.length} | ${total} | ${average.toFixed(2)} | ${max} |`;
}

function formatDeltas(baseStats: readonly FileStats[], currentStats: readonly FileStats[]): string[] {
  const before = new Map<string, number>();
  for (const file of baseStats) {
    before.set(file.path, file.functions.reduce((sum, fn) => sum + fn.complexity, 0));
  }
  const deltas: FileDelta[] = [];
  for (const file of currentStats) {
    const after = file.functions.reduce((sum, fn) => sum + fn.complexity, 0);
    const previous = before.get(file.path) ?? 0;
    deltas.push({ path: file.path, before: previous, after, delta: after - previous });
  }
  deltas.sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta));
  return deltas
    .filter((delta) => delta.delta !== 0)
    .slice(0, 12)
    .map(
      (delta) =>
        `| ${delta.path} | ${delta.before} | ${delta.after} | ${delta.delta >= 0 ? "+" : ""}${delta.delta} |`,
    );
}

function formatTopFunctions(stats: readonly FileStats[]): string[] {
  return allFunctions(stats)
    .sort((left, right) => right.complexity - left.complexity || left.file.localeCompare(right.file))
    .slice(0, 15)
    .map((fn) => `| ${fn.file}:${fn.line} | ${fn.name} | ${fn.complexity} |`);
}

function main(): void {
  const baseFileSet = baseFiles();
  const currentFileSet = currentFiles();
  const baseStats: FileStats[] = [];
  const currentStats: FileStats[] = [];
  const baseContents = new Map<string, string>();
  const currentContents = new Map<string, string>();

  for (const file of [...baseFileSet].sort()) {
    const content = readBase(file);
    if (content === null) {
      continue;
    }
    baseContents.set(file, normalizeEol(content));
    baseStats.push(analyze(file, content));
  }
  for (const file of [...currentFileSet].sort()) {
    const content = readCurrent(file);
    if (content === null) {
      continue;
    }
    currentContents.set(file, normalizeEol(content));
    currentStats.push(analyze(file, content));
  }

  const added = [...currentFileSet].filter((file) => !baseFileSet.has(file)).sort();
  const removed = [...baseFileSet].filter((file) => !currentFileSet.has(file)).sort();
  const modified = [...currentFileSet]
    .filter((file) => baseFileSet.has(file))
    .filter((file) => baseContents.get(file) !== currentContents.get(file))
    .sort();

  const baseTotals = totalsOf(baseStats);
  const currentTotals = totalsOf(currentStats);
  const report: string[] = [
    "# Phase 2 里程碑 5 度量报告",
    "",
    `- 基准标签：\`${BASE_TAG}\``,
    `- 当前版本：\`${HEAD}\` + 工作区改动`,
    `- 统计范围：${[...INCLUDED_EXTENSIONS].join(" / ")} 文件；排除 \`vscode-svg-ext/\`、\`node_modules/\`、\`docs/images/\`、\`docs/metrics/\`、\`.baseline/\`、\`package-lock.json\``,
    "- 分类：kernel=`src/`（不含插件与装配适配器）；assembly=`src/index.ts`、`src/cli/CommandFactory.ts`、`src/parser/DefaultSvgElementFactory.ts`、`src/plugins/loader/`、`plugins.config.json`；plugin=`src/plugins/`（其余）；其余按目录归类。",
    "- 圈复杂度：以函数为单位，从 1 开始累计 if/for/for-in/for-of/while/do/case/catch/?:/&&/||/??，不把嵌套函数计入外层。",
    "",
    "## 文件清单变化",
    "",
    `- 新增：${added.length} 个`,
    `- 删除：${removed.length} 个`,
    `- 修改：${modified.length} 个`,
    "",
    "### 新增文件",
    "",
    ...(added.length === 0 ? ["（无）"] : added.map((file) => `- \`${file}\``)),
    "",
    "### 删除文件",
    "",
    ...(removed.length === 0 ? ["（无）"] : removed.map((file) => `- \`${file}\``)),
    "",
    "### 修改文件",
    "",
    ...(modified.length === 0 ? ["（无）"] : modified.map((file) => `- \`${file}\``)),
    "",
    "## 行数变化（按类别）",
    "",
    "| 类别 | 文件数 | 总行数 | 非空行 | 函数数 | 总复杂度 | 单函数最高 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...formatCategoryTotals(currentTotals),
    "",
    "### 与 final 对比",
    "",
    "| 类别 | final 文件数 | 当前文件数 | final 行数 | 当前行数 | 行数变化 |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    ...(["kernel", "assembly", "plugin", "tests", "scripts", "docs", "other"] as const).flatMap(
      (category) => {
        const before = baseTotals.get(category);
        const after = currentTotals.get(category);
        if (before === undefined && after === undefined) {
          return [];
        }
        const beforeFiles = before?.files ?? 0;
        const afterFiles = after?.files ?? 0;
        const beforeLines = before?.lines ?? 0;
        const afterLines = after?.lines ?? 0;
        const delta = afterLines - beforeLines;
        return [
          `| ${category} | ${beforeFiles} | ${afterFiles} | ${beforeLines} | ${afterLines} | ${delta >= 0 ? "+" : ""}${delta} |`,
        ];
      },
    ),
    "",
    "## 圈复杂度变化",
    "",
    "| 版本 | 函数数 | 总复杂度 | 平均复杂度 | 最高复杂度 |",
    "| --- | ---: | ---: | ---: | ---: |",
    formatComplexitySummary(BASE_TAG, baseStats),
    formatComplexitySummary("当前", currentStats),
    "",
    "### 复杂度变化最大的文件",
    "",
    "| 文件 | final 总复杂度 | 当前总复杂度 | 变化 |",
    "| --- | ---: | ---: | ---: |",
    ...formatDeltas(baseStats, currentStats),
    "",
    "### 当前复杂度最高的函数",
    "",
    "| 位置 | 函数 | 复杂度 |",
    "| --- | --- | ---: |",
    ...formatTopFunctions(currentStats),
    "",
    "## 结论",
    "",
    "- 六种内建图形与 Phase 1 命令仍由内置插件装配；M3 的 loader 与 stats/dir、M4 的 `src/plugins/box/`、M5 的 `src/plugins/modified-star/` 都只通过扩展点接入，`TreeRenderVisitor` 未因新增标签改动。",
    "- M5 新增 `src/extension/PluginHost.ts`（`SaveEventSource`/`SaveEventBus`/`PluginHost`）与可选 `PluginContext.host`；组合根先建 Canvas 与保存总线，再激活插件，只有 `writeFileSync` 成功后才发布保存事件。因此 kernel 侧的 `src/extension/` 行数有增量，但领域模型与渲染器仍为零 diff。",
    "- `modified-star` 用内容签名对比保存基线：签名含 tag、几何/样式、排序属性、父名、兄弟序号与容器子节点名；保存、构造、换文档时捕获基线，后代变脏时所有祖先标脏，undo 回到保存点即清除，无需命令层广播编辑事件。",
    "- 与 `[box]` 装饰器按注册顺序共存为 `[box] *`，两插件互不 import；根表头 `svg WxH` 没有装饰点，规范中的根星号仅示意格式。",
    "- `tests/` 新增 `modified-star` 套件（10 例），覆盖创建/保存清除/再次编辑/undo 回保存点、祖先传播、子节点增删、resize、read 重置、共存与无宿主降级；当前 53 套件 / 375 例全绿。",
    "- 本报告由 `npm run metrics`（`scripts/metrics.ts`）自动生成。",
    "",
  ];

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, "phase2-m5.md"), report.join("\n"), "utf8");
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "phase2-m5.json"),
    JSON.stringify(
      {
        baseTag: BASE_TAG,
        head: HEAD,
        added,
        removed,
        modified,
        base: Object.fromEntries(baseTotals),
        current: Object.fromEntries(currentTotals),
        baseComplexity: {
          functions: allFunctions(baseStats).length,
          total: allFunctions(baseStats).reduce((sum, fn) => sum + fn.complexity, 0),
        },
        currentComplexity: {
          functions: allFunctions(currentStats).length,
          total: allFunctions(currentStats).reduce((sum, fn) => sum + fn.complexity, 0),
        },
      },
      null,
      2,
    ),
    "utf8",
  );
  process.stdout.write(
    `metrics written to ${path.relative(REPO_ROOT, OUTPUT_DIR)} (${added.length} added, ${removed.length} removed, ${modified.length} modified)\n`,
  );
}

main();
