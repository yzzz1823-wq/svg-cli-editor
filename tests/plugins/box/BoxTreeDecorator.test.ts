import { BoxTreeDecorator } from "../../../src/plugins/box/BoxTreeDecorator";
import { Box } from "../../../src/plugins/box/Box";
import { Group } from "../../../src/shapes/Group";
import { Rect } from "../../../src/shapes/Rect";
import { createCliHarness } from "../../helpers/CliHarness";

describe("BoxTreeDecorator", () => {
  it("只给 Box 返回 [box] 标记", () => {
    const decorator = new BoxTreeDecorator();

    expect(decorator.getName()).toBe("box-type-label");
    expect(decorator.decorate(new Box("n1"))).toBe("[box]");
    expect(decorator.decorate(new Group("g1"))).toBeNull();
    expect(decorator.decorate(new Rect("r1", 0, 0, 1, 1))).toBeNull();
  });

  it("tree 同时显示 [box] 类型标签与 modified-star", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.executeLine('create box n1 120 100 160 60 "开始"');
    harness.executeLine("create g g1");

    harness.executeLine("tree");
    const tree = harness.output.linesWritten().at(-1) ?? "";

    expect(tree).toBe(
      [
        "svg 800x600",
        "├─ n1 [g] [box] *",
        "│  ├─ n1-rect [rect] *",
        '│  └─ n1-label [text] "开始" *',
        "└─ g1 [g] *",
      ].join("\n"),
    );
  });

  it("嵌套 box 的每一层都获得标记", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.executeLine('create box outer 0 0 100 50 "外"');
    harness.executeLine('create box inner 10 10 20 20 "内" in outer');

    harness.executeLine("tree");
    const tree = harness.output.linesWritten().at(-1) ?? "";

    expect(tree.match(/\[box\]/g)).toHaveLength(2);
    expect(tree).toContain("outer [g] [box]");
    expect(tree).toContain("inner [g] [box]");
  });
});
