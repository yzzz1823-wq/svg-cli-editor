import { createCliHarness } from "../../helpers/CliHarness";

describe("stats 命令插件", () => {
  it("空文档输出零统计", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.executeLine("stats");

    expect(harness.output.linesWritten()).toContain("(total 0, containers 0)");
  });

  it("按类型首次出现顺序统计叶子，并单独统计容器", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.run("create g g1");
    harness.run("create rect r1 0 0 10 10 in g1");
    harness.run("create circle c1 0 0 5");
    harness.run("create circle c2 1 1 2");
    harness.run("create text t1 0 0 hello");

    harness.executeLine("stats");

    expect(harness.output.linesWritten().at(-1)).toBe(
      "rect: 1  circle: 2  text: 1  (total 4, containers 1)",
    );
  });

  it("嵌套分组按当前子节点顺序深度优先统计", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.run("create g outer");
    harness.run("create rect r1 0 0 1 1 in outer");
    harness.run("create g inner in outer");
    harness.run("create circle c1 0 0 2 in inner");
    harness.run("create text t1 0 0 label");
    harness.run("create rect r2 0 0 3 3");

    harness.executeLine("stats");

    expect(harness.output.linesWritten().at(-1)).toBe(
      "rect: 2  circle: 1  text: 1  (total 4, containers 2)",
    );
  });

  it("容器内的叶子与根级叶子合计到 total", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.run("create g g1");
    harness.run("create rect r1 0 0 1 1 in g1");
    harness.run("create circle c1 0 0 2");

    harness.executeLine("stats");

    expect(harness.output.linesWritten().at(-1)).toBe(
      "rect: 1  circle: 1  (total 2, containers 1)",
    );
  });

  it("只读命令不进入 undo/redo 历史", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.run("create rect r1 0 0 1 1");
    const undoDepth = harness.manager.undoDepth();
    const redoDepth = harness.manager.redoDepth();

    harness.executeLine("stats");

    expect(harness.manager.undoDepth()).toBe(undoDepth);
    expect(harness.manager.redoDepth()).toBe(redoDepth);
  });

  it("无文档时提示先 init/read", () => {
    const harness = createCliHarness({
      initializeDocument: false,
      optionalPlugins: true,
    });

    harness.executeLine("stats");

    expect(harness.output.linesWritten()).toContain(
      "error: no document. use 'init' or 'read' first",
    );
  });

  it("stats 自动出现在 help 中", () => {
    const harness = createCliHarness({ optionalPlugins: true });

    harness.executeLine("help");

    const help = harness.output.linesWritten().join("\n");
    expect(help).toContain("  stats");
  });

  it("stats 不接受参数", () => {
    const harness = createCliHarness({ optionalPlugins: true });

    harness.executeLine("stats extra");

    expect(harness.output.linesWritten().at(-1)).toBe("error: 用法：stats");
  });
});
