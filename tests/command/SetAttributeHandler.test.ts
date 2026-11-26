import { AttributeHandlerRegistry } from "../../src/extension/AttributeHandlerRegistry";
import { Canvas } from "../../src/core/Canvas";
import { CommandManager } from "../../src/command/CommandManager";
import { DefaultContainerFactory } from "../../src/core/DefaultContainerFactory";
import { Group } from "../../src/shapes/Group";
import { Rect } from "../../src/shapes/Rect";
import { SetAttributeCommand } from "../../src/command/SetAttributeCommand";
import { RecordingObserver } from "../helpers/RecordingObserver";
import type { AttributeAssignment } from "../../src/extension/AttributeAssignment";
import type { AttributeComposition } from "../../src/extension/AttributeComposition";
import type { AttributeHandler } from "../../src/extension/AttributeHandler";
import type { AttributeTransaction } from "../../src/extension/AttributeTransaction";
import type { Shape } from "../../src/core/Shape";

type Effect = (
  target: Shape,
  assignment: AttributeAssignment,
  transaction: AttributeTransaction,
) => void;

class MutatingHandler implements AttributeHandler {
  calls = 0;

  constructor(
    private readonly name: string,
    private readonly effect: Effect,
    private readonly fail = false,
    private readonly priority = 0,
    private readonly composition: AttributeComposition = "chain",
  ) {}

  getName(): string {
    return this.name;
  }

  handles(_target: Shape, attribute: string): boolean {
    return attribute === "fill";
  }

  getPriority(): number {
    return this.priority;
  }

  getComposition(): AttributeComposition {
    return this.composition;
  }

  apply(
    target: Shape,
    assignment: AttributeAssignment,
    transaction: AttributeTransaction,
  ): void {
    this.calls += 1;
    this.effect(target, assignment, transaction);
    if (this.fail) {
      throw new Error("handler boom");
    }
  }
}

function setup(): {
  canvas: Canvas;
  manager: CommandManager;
  rect: Rect;
  observer: RecordingObserver;
} {
  const canvas = new Canvas(new DefaultContainerFactory());
  canvas.init(800, 600);
  const rect = new Rect("r1", 0, 0, 10, 10);
  canvas.addShape(rect);
  const manager = new CommandManager();
  const observer = new RecordingObserver();
  canvas.attach(observer);
  return { canvas, manager, rect, observer };
}

function setCommand(
  canvas: Canvas,
  target: Shape,
  handlers: AttributeHandlerRegistry,
  attribute = "fill",
  value = "blue",
): SetAttributeCommand {
  return new SetAttributeCommand(canvas, target, {}, {
    handlers,
    assignment: { attribute, value },
  });
}

describe("SetAttributeCommand 属性处理器契约", () => {
  it("成功时只产生一个 undo 单元与一次 set 事件，undo/redo 整体恢复", () => {
    const { canvas, manager, rect, observer } = setup();
    const before = rect.getStyle().fill;
    const registry = new AttributeHandlerRegistry();
    const handler = new MutatingHandler("fill", (target, assignment, transaction) => {
      transaction.set(target, { fill: assignment.value });
    });
    registry.register(handler);

    manager.execute(setCommand(canvas, rect, registry));
    expect(handler.calls).toBe(1);
    expect(rect.getStyle().fill).toBe("blue");
    expect(observer.operations()).toEqual(["set"]);

    manager.undo();
    expect(rect.getStyle().fill).toBe(before);
    expect(observer.operations()).toEqual(["set", "set"]);

    manager.redo();
    expect(rect.getStyle().fill).toBe("blue");
    expect(observer.operations()).toEqual(["set", "set", "set"]);
  });

  it("处理器部分修改后抛错时全部回滚，命令不入栈且不发事件", () => {
    const { canvas, manager, rect, observer } = setup();
    const before = rect.captureState();
    const registry = new AttributeHandlerRegistry();
    registry.register(
      new MutatingHandler(
        "partial",
        (target, _assignment, transaction) => {
          transaction.set(target, { fill: "red", x: 50 });
        },
        true,
      ),
    );

    expect(() => manager.execute(setCommand(canvas, rect, registry))).toThrow(/handler boom/);
    expect(rect.captureState()).toEqual(before);
    expect(observer.operations()).toEqual([]);
    expect(() => manager.undo()).toThrow(/没有可撤销/);
  });

  it("多个 chain 处理器都执行，但只提交一次；exclusive 截断后续处理器", () => {
    const { canvas, manager, rect, observer } = setup();
    const registry = new AttributeHandlerRegistry();
    const first = new MutatingHandler(
      "first",
      (target, _assignment, transaction) => {
        transaction.set(target, { fill: "red" });
      },
      false,
      10,
      "exclusive",
    );
    const second = new MutatingHandler(
      "second",
      (target, _assignment, transaction) => {
        transaction.set(target, { stroke: "blue" });
      },
      false,
      0,
      "chain",
    );
    registry.register(second);
    registry.register(first);

    manager.execute(setCommand(canvas, rect, registry));
    expect(first.calls).toBe(1);
    expect(second.calls).toBe(0);
    expect(observer.operations()).toEqual(["set"]);
  });

  it("处理器可修改子部件，事务整体撤销/重做", () => {
    const { canvas, manager, observer } = setup();
    const group = new Group("g1");
    const child = new Rect("child", 0, 0, 10, 10);
    group.append(child);
    canvas.addShape(group);
    observer.reset();
    const before = child.getStyle().fill;

    const registry = new AttributeHandlerRegistry();
    registry.register(
      new MutatingHandler("box-fill", (_target, assignment, transaction) => {
        transaction.set(child, { fill: assignment.value });
      }),
    );

    manager.execute(setCommand(canvas, group, registry));
    expect(child.getStyle().fill).toBe("blue");
    expect(observer.operations()).toEqual(["set"]);
    expect(observer.last()?.shape).toBe(group);

    manager.undo();
    expect(child.getStyle().fill).toBe(before);
    expect(observer.last()?.shape).toBe(group);
    expect(observer.operations()).toEqual(["set", "set"]);

    manager.redo();
    expect(child.getStyle().fill).toBe("blue");
    expect(observer.operations()).toEqual(["set", "set", "set"]);
  });

  it("没有命中处理器时回退到内核补丁路径", () => {
    const { canvas, manager, rect, observer } = setup();
    const before = rect.getStyle().fill;
    const registry = new AttributeHandlerRegistry();

    manager.execute(
      new SetAttributeCommand(
        canvas,
        rect,
        { fill: "green" },
        { handlers: registry, assignment: { attribute: "fill", value: "green" } },
      ),
    );
    expect(rect.getStyle().fill).toBe("green");
    expect(observer.operations()).toEqual(["set"]);

    manager.undo();
    expect(rect.getStyle().fill).toBe(before);
  });
});
