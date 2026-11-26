import { CliError } from "../../../src/errors/CliError";
import { Box } from "../../../src/plugins/box";
import { BoxShapeProvider } from "../../../src/plugins/box/BoxShapeProvider";
import { createCliHarness } from "../../helpers/CliHarness";
import type { ShapePositionalRequest } from "../../../src/extension/ShapePositionalRequest";

const provider = new BoxShapeProvider();

const request = (
  name: string,
  args: readonly string[],
): ShapePositionalRequest => ({ type: "box", name, args });

const boxHarness = () => createCliHarness({ optionalPlugins: true });

describe("BoxShapeProvider", () => {
  it("声明 box 类型、高于内建 g 的读回优先级，且不参与 add", () => {
    expect(provider.getShapeName()).toBe("box");
    expect(provider.getCreateNames()).toEqual(["box"]);
    expect(provider.getAddNames()).toEqual([]);
    expect(provider.getPriority()).toBeGreaterThan(0);
  });

  it("创建背景矩形与居中文本，并写入 data-kind 标记", () => {
    const box = provider.createFromPositional(
      request("n1", ["120", "100", "160", "60", "开始"]),
    );

    expect(box).toBeInstanceOf(Box);
    const typed = box as Box;
    expect(typed.getTag()).toBe("g");
    expect(typed.getAttributes()["data-kind"]).toBe("box");

    const rect = typed.getRect();
    expect(rect.getName()).toBe("n1-rect");
    expect(rect.getX()).toBe(120);
    expect(rect.getY()).toBe(100);
    expect(rect.getWidth()).toBe(160);
    expect(rect.getHeight()).toBe(60);
    expect(rect.getStyle()).toEqual({
      fill: "#4a90d9",
      stroke: "#000000",
      strokeWidth: 1,
    });

    const label = typed.getLabel();
    expect(label.getName()).toBe("n1-label");
    expect(label.getX()).toBe(200);
    expect(label.getY()).toBe(130);
    expect(label.getContent()).toBe("开始");
    expect(label.getAttributes()).toEqual({
      "text-anchor": "middle",
      "dominant-baseline": "middle",
    });
    expect(label.getStyle()).toEqual({
      fill: "#ffffff",
      stroke: null,
      strokeWidth: 1,
    });
    expect(typed.hasRequiredChildren()).toBe(true);
  });

  it("通过 CLI 创建 box，并可创建到另一个 box 中", () => {
    const harness = boxHarness();
    harness.executeLine('create box outer 120 100 160 60 "开始"');
    harness.executeLine('create box inner 10 20 30 40 "内部" in outer');

    const outer = harness.canvas.findShape("outer");
    expect(outer).toBeInstanceOf(Box);
    const inner = harness.canvas.findShape("inner");
    expect(inner).toBeInstanceOf(Box);
    expect(inner?.getParent()).toBe(outer);
    expect(harness.output.all()).not.toContain("error:");

    harness.executeLine("tree");
    const tree = harness.output.linesWritten().at(-1) ?? "";
    expect(tree).toContain("outer [g] [box]");
    expect(tree).toContain("inner [g] [box]");
  });

  it("拒绝参数数量错误、非数字和非正宽高，且不污染文档", () => {
    const harness = boxHarness();

    harness.executeLine("create box missing 0 0 10");
    expect(harness.output.linesWritten().at(-1)).toContain("用法：create box");

    harness.executeLine("create box bad-number 0 0 abc 10 \"T\"");
    expect(harness.output.linesWritten().at(-1)).toContain("width 必须是数字");

    harness.executeLine("create box zero 0 0 0 10 \"T\"");
    expect(harness.output.linesWritten().at(-1)).toContain("width 必须大于 0");

    harness.executeLine("create box negative 0 0 10 -1 \"T\"");
    expect(harness.output.linesWritten().at(-1)).toContain("height 必须大于 0");

    expect(harness.canvas.findShape("missing")).toBeNull();
    expect(harness.canvas.findShape("bad-number")).toBeNull();
    expect(harness.canvas.findShape("zero")).toBeNull();
    expect(harness.canvas.findShape("negative")).toBeNull();
    expect(harness.manager.undoDepth()).toBe(0);
  });

  it("直接调用时也把非法输入转成 CliError", () => {
    expect(() =>
      provider.createFromPositional(request("n1", ["0", "0", "10"])),
    ).toThrow(CliError);
    expect(() =>
      provider.createFromPositional(request("n1", ["0", "0", "abc", "10", "T"])),
    ).toThrow(/width 必须是数字/);
    expect(() =>
      provider.createFromPositional(request("n1", ["0", "0", "10", "0", "T"])),
    ).toThrow(/height 必须大于 0/);
  });

  it("未加载 box 插件时 create 明确报告 unknown shape type", () => {
    const harness = createCliHarness();
    harness.executeLine('create box n1 0 0 10 10 "T"');

    expect(harness.output.linesWritten().at(-1)).toBe(
      "error: unknown shape type: box (is the plugin loaded?)",
    );
  });
});
