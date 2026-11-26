import { Canvas } from "../../../src/core/Canvas";
import { CommandManager } from "../../../src/command/CommandManager";
import { DefaultContainerFactory } from "../../../src/core/DefaultContainerFactory";
import { SaveEventBus } from "../../../src/extension/PluginHost";
import { SetAttributeCommand } from "../../../src/command/SetAttributeCommand";
import { TreeDecoratorRegistry } from "../../../src/extension/TreeDecoratorRegistry";
import { TreeRenderVisitor } from "../../../src/visitor/TreeRenderVisitor";
import { Group } from "../../../src/shapes/Group";
import { Rect } from "../../../src/shapes/Rect";
import { Box } from "../../../src/plugins/box";
import { BoxTreeDecorator } from "../../../src/plugins/box/BoxTreeDecorator";
import { createPluginContext } from "../../../src/extension/PluginContext";
import {
  ModifiedStarPlugin,
  ModifiedStarTreeDecorator,
} from "../../../src/plugins/modified-star";
import { createCliHarness } from "../../helpers/CliHarness";

interface Fixture {
  readonly canvas: Canvas;
  readonly bus: SaveEventBus;
  readonly decorator: ModifiedStarTreeDecorator;
}

function fixture(): Fixture {
  const canvas = new Canvas(new DefaultContainerFactory());
  canvas.init(800, 600);
  const bus = new SaveEventBus();
  const decorator = new ModifiedStarTreeDecorator(canvas, bus);
  decorator.start();
  return { canvas, bus, decorator };
}

describe("ModifiedStarTreeDecorator", () => {
  it("无画布时保持静默，不产生标签", () => {
    const decorator = new ModifiedStarTreeDecorator();
    const rect = new Rect("r1", 0, 0, 10, 10);
    expect(decorator.getName()).toBe("modified-star");
    expect(decorator.decorate(rect)).toBeNull();
  });

  it("新增节点标星，保存后清除", () => {
    const { canvas, bus, decorator } = fixture();
    const rect = new Rect("r1", 0, 0, 10, 10);
    canvas.addShape(rect);

    expect(decorator.decorate(rect)).toBe("*");
    bus.publish();
    expect(decorator.decorate(rect)).toBeNull();
  });

  it("状态机：编辑→保存→编辑→撤销回保存点→重做", () => {
    const { canvas, bus, decorator } = fixture();
    const manager = new CommandManager();
    const rect = new Rect("r1", 0, 0, 10, 10);
    canvas.addShape(rect);
    bus.publish();
    expect(decorator.decorate(rect)).toBeNull();

    manager.execute(new SetAttributeCommand(canvas, rect, { fill: "#ff0000" }));
    expect(decorator.decorate(rect)).toBe("*");

    bus.publish();
    manager.clear();
    expect(decorator.decorate(rect)).toBeNull();

    manager.execute(new SetAttributeCommand(canvas, rect, { width: 20 }));
    manager.execute(new SetAttributeCommand(canvas, rect, { height: 30 }));
    expect(decorator.decorate(rect)).toBe("*");

    manager.undo();
    expect(decorator.decorate(rect)).toBe("*");

    manager.undo();
    expect(decorator.decorate(rect)).toBeNull();

    manager.redo();
    expect(decorator.decorate(rect)).toBe("*");
  });

  it("祖先随后代变脏，后代全部撤销后祖先恢复干净", () => {
    const { canvas, bus, decorator } = fixture();
    const manager = new CommandManager();
    const group = new Group("g1");
    const rect = new Rect("r1", 0, 0, 10, 10);
    group.append(rect);
    canvas.addShape(group);
    bus.publish();
    expect(decorator.decorate(group)).toBeNull();

    manager.execute(new SetAttributeCommand(canvas, rect, { width: 20 }));
    expect(decorator.decorate(rect)).toBe("*");
    expect(decorator.decorate(group)).toBe("*");

    manager.undo();
    expect(decorator.decorate(rect)).toBeNull();
    expect(decorator.decorate(group)).toBeNull();
  });

  it("增删直接子节点会弄脏容器", () => {
    const { canvas, bus, decorator } = fixture();
    const group = new Group("g1");
    const rect = new Rect("r1", 0, 0, 10, 10);
    group.append(rect);
    canvas.addShape(group);
    bus.publish();

    const second = new Rect("r2", 20, 0, 10, 10);
    canvas.addShape(second, group);
    expect(decorator.decorate(group)).toBe("*");

    bus.publish();
    expect(decorator.decorate(group)).toBeNull();
    canvas.removeShape(second);
    expect(decorator.decorate(group)).toBe("*");
  });

  it("调整画布尺寸会弄脏全部节点，保存后清除", () => {
    const { canvas, bus, decorator } = fixture();
    const rect = new Rect("r1", 0, 0, 10, 10);
    canvas.addShape(rect);
    bus.publish();
    expect(decorator.decorate(rect)).toBeNull();

    canvas.resize(1024, 768);
    expect(decorator.decorate(rect)).toBe("*");

    bus.publish();
    expect(decorator.decorate(rect)).toBeNull();
  });

  it("read/load 替换文档后重新建立基线", () => {
    const { canvas, bus, decorator } = fixture();
    const rect = new Rect("r1", 0, 0, 10, 10);
    canvas.addShape(rect);
    expect(decorator.decorate(rect)).toBe("*");

    const root = new Group("root");
    const loaded = new Rect("r2", 0, 0, 20, 20);
    root.append(loaded);
    canvas.load(root, 640, 480);

    expect(decorator.decorate(loaded)).toBeNull();
    canvas.addShape(new Rect("r3", 0, 0, 5, 5));
    expect(decorator.decorate(loaded)).toBeNull();
    expect(decorator.decorate(canvas.findShape("r3") as Rect)).toBe("*");
    bus.publish();
    expect(decorator.decorate(loaded)).toBeNull();
  });

  it("与 box 标签按注册顺序拼接", () => {
    const { canvas, decorator } = fixture();
    const registry = new TreeDecoratorRegistry();
    registry.register(decorator);
    registry.register(new BoxTreeDecorator());
    const box = Box.create("n1", 0, 0, 100, 50, "开始");
    canvas.addShape(box);

    expect(new TreeRenderVisitor(registry).render(canvas)).toBe(
      [
        "svg 800x600",
        "└─ n1 [g] * [box]",
        "   ├─ n1-rect [rect] *",
        '   └─ n1-label [text] "开始" *',
      ].join("\n"),
    );
  });

  it("ModifiedStarPlugin 在没有宿主服务时也能安全注册", () => {
    const context = createPluginContext();
    new ModifiedStarPlugin().activate(context);

    expect(
      context.decorators.getDecorators().map((decorator) => decorator.getName()),
    ).toEqual(["modified-star"]);
    const rect = new Rect("r1", 0, 0, 10, 10);
    expect(context.decorators.decorate(rect)).toBe("");
  });

  it("CLI 集成：create→tree 标星，save 后清除，set 后再标星", () => {
    const harness = createCliHarness({ optionalPlugins: true });
    harness.executeLine("create rect r1 0 0 10 10");
    harness.executeLine("tree");
    expect(harness.output.linesWritten().at(-1)?.split("\n").at(-1)).toBe(
      "└─ r1 [rect] *",
    );

    harness.executeLine("save out.svg");
    harness.executeLine("tree");
    expect(harness.output.linesWritten().at(-1)?.split("\n").at(-1)).toBe(
      "└─ r1 [rect]",
    );

    harness.executeLine("set r1 width 20");
    harness.executeLine("tree");
    expect(harness.output.linesWritten().at(-1)?.split("\n").at(-1)).toBe(
      "└─ r1 [rect] *",
    );

    harness.executeLine("undo");
    harness.executeLine("tree");
    expect(harness.output.linesWritten().at(-1)?.split("\n").at(-1)).toBe(
      "└─ r1 [rect]",
    );
  });
});
