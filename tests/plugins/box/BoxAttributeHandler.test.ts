import { Box } from "../../../src/plugins/box";
import { BoxAttributeHandler } from "../../../src/plugins/box/BoxAttributeHandler";
import { Group } from "../../../src/shapes/Group";
import { Rect } from "../../../src/shapes/Rect";
import { createCliHarness } from "../../helpers/CliHarness";
import { RecordingObserver } from "../../helpers/RecordingObserver";

const setup = () => {
  const harness = createCliHarness({ optionalPlugins: true });
  harness.executeLine('create box n1 120 100 160 60 "开始"');
  const box = harness.canvas.findShape("n1") as Box;
  const observer = new RecordingObserver();
  harness.canvas.attach(observer);
  harness.manager.clear();
  observer.reset();
  return { harness, box, observer };
};

describe("BoxAttributeHandler", () => {
  it("只声明并处理 box 支持的属性", () => {
    const handler = new BoxAttributeHandler();
    const box = Box.create("n1", 0, 0, 10, 10, "T");

    expect(handler.getName()).toBe("box-attributes");
    expect(handler.getPriority()).toBe(10);
    expect(handler.getComposition()).toBe("exclusive");
    for (const attribute of [
      "x",
      "y",
      "width",
      "height",
      "label",
      "text",
      "fill",
      "stroke",
      "stroke-width",
    ]) {
      expect(handler.handles(box, attribute)).toBe(true);
    }
    expect(handler.handles(box, "opacity")).toBe(false);
    expect(handler.handles(new Group("g1"), "x")).toBe(false);
    expect(handler.handles(new Rect("r1", 0, 0, 1, 1), "x")).toBe(false);
  });

  it("修改位置与尺寸时联动 rect 和居中文本", () => {
    const { harness, box, observer } = setup();
    const rect = box.getRect();
    const label = box.getLabel();

    harness.executeLine("set n1 x 200");
    expect(rect.getX()).toBe(200);
    expect(label.getX()).toBe(280);
    expect(label.getY()).toBe(130);

    harness.executeLine("set n1 y 50");
    expect(rect.getY()).toBe(50);
    expect(label.getY()).toBe(80);

    harness.executeLine("set n1 width 200");
    expect(rect.getWidth()).toBe(200);
    expect(label.getX()).toBe(300);

    harness.executeLine("set n1 height 100");
    expect(rect.getHeight()).toBe(100);
    expect(label.getY()).toBe(100);

    // 四次 set，每次一个 set 事件、一个 undo 单元。
    expect(observer.operations()).toEqual(["set", "set", "set", "set"]);
    expect(harness.manager.undoDepth()).toBe(4);
    expect(harness.output.all()).not.toContain("error:");
  });

  it("一次 set 只产生一个 undo 单元，undo/redo 恢复整组联动", () => {
    const { harness, box, observer } = setup();
    const rect = box.getRect();
    const label = box.getLabel();

    harness.executeLine("set n1 width 200");
    expect(observer.operations()).toEqual(["set"]);
    expect(harness.manager.undoDepth()).toBe(1);

    harness.manager.undo();
    expect(rect.getWidth()).toBe(160);
    expect(label.getX()).toBe(200);
    expect(observer.operations()).toEqual(["set", "set"]);
    expect(harness.manager.redoDepth()).toBe(1);

    harness.manager.redo();
    expect(rect.getWidth()).toBe(200);
    expect(label.getX()).toBe(220);
    expect(observer.operations()).toEqual(["set", "set", "set"]);
    expect(harness.manager.undoDepth()).toBe(1);
  });

  it("修改文本与样式只作用于对应子部件", () => {
    const { harness, box, observer } = setup();
    const rect = box.getRect();
    const label = box.getLabel();

    harness.executeLine('set n1 label "加载中"');
    expect(label.getContent()).toBe("加载中");
    harness.executeLine('set n1 text "完成"');
    expect(label.getContent()).toBe("完成");

    harness.executeLine("set n1 fill #f5a623");
    expect(rect.getStyle().fill).toBe("#f5a623");
    expect(label.getStyle().fill).toBe("#ffffff");

    harness.executeLine("set n1 stroke none");
    expect(rect.getStyle().stroke).toBeNull();

    harness.executeLine("set n1 stroke-width 3");
    expect(rect.getStyle().strokeWidth).toBe(3);

    expect(observer.operations()).toEqual(["set", "set", "set", "set", "set"]);
    expect(harness.manager.undoDepth()).toBe(5);
  });

  it("非法尺寸在修改中途抛错并静默回滚，不产生事件也不入 undo 栈", () => {
    const { harness, box, observer } = setup();
    const rect = box.getRect();
    const label = box.getLabel();
    const beforeRect = rect.captureState();
    const beforeLabel = label.captureState();

    harness.executeLine("set n1 width -5");
    expect(harness.output.linesWritten().at(-1)).toContain("width 必须大于 0");
    expect(rect.captureState()).toEqual(beforeRect);
    expect(label.captureState()).toEqual(beforeLabel);
    expect(observer.operations()).toEqual([]);
    expect(harness.manager.undoDepth()).toBe(0);

    harness.executeLine("set n1 height 0");
    expect(harness.output.linesWritten().at(-1)).toContain("height 必须大于 0");
    expect(rect.captureState()).toEqual(beforeRect);
    expect(label.captureState()).toEqual(beforeLabel);
    expect(observer.operations()).toEqual([]);
    expect(harness.manager.undoDepth()).toBe(0);
  });

  it("非数字与非有限值在写入前就被拒绝", () => {
    const { harness, box, observer } = setup();
    const rect = box.getRect();
    const label = box.getLabel();
    const beforeRect = rect.captureState();
    const beforeLabel = label.captureState();

    harness.executeLine("set n1 width abc");
    expect(harness.output.linesWritten().at(-1)).toContain("width 必须是数字");
    harness.executeLine("set n1 height Infinity");
    expect(harness.output.linesWritten().at(-1)).toContain("height 必须是数字");
    harness.executeLine("set n1 stroke-width -1");
    expect(harness.output.linesWritten().at(-1)).toContain(
      "stroke-width 必须大于等于 0",
    );

    expect(rect.captureState()).toEqual(beforeRect);
    expect(label.captureState()).toEqual(beforeLabel);
    expect(observer.operations()).toEqual([]);
    expect(harness.manager.undoDepth()).toBe(0);
  });

  it("必要子部件不能被单独删除", () => {
    const { harness } = setup();

    harness.executeLine("delete n1-label");
    expect(harness.output.linesWritten().at(-1)).toContain("必要子部件");
    expect(harness.canvas.findShape("n1-label")).not.toBeNull();
    expect(harness.manager.undoDepth()).toBe(0);
  });
});
