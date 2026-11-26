import { AttributeTransaction } from "../../src/extension/AttributeTransaction";
import { Canvas } from "../../src/core/Canvas";
import { DefaultContainerFactory } from "../../src/core/DefaultContainerFactory";
import { Rect } from "../../src/shapes/Rect";
import { RecordingObserver } from "../helpers/RecordingObserver";

function setup(): { canvas: Canvas; rect: Rect; observer: RecordingObserver } {
  const canvas = new Canvas(new DefaultContainerFactory());
  canvas.init(800, 600);
  const rect = new Rect("r1", 0, 0, 10, 10);
  canvas.addShape(rect);
  const observer = new RecordingObserver();
  canvas.attach(observer);
  return { canvas, rect, observer };
}

describe("AttributeTransaction", () => {
  it("set 不通知，commit 只发一次 set 事件", () => {
    const { canvas, rect, observer } = setup();
    const before = rect.getStyle().fill;
    const transaction = new AttributeTransaction(canvas, rect);

    transaction.set(rect, { fill: "red" });
    expect(rect.getStyle().fill).toBe("red");
    expect(observer.operations()).toEqual([]);

    transaction.commit();
    transaction.commit();
    expect(observer.operations()).toEqual(["set"]);
    expect(observer.last()?.shape).toBe(rect);
    expect(before).not.toBe("red");
  });

  it("rollback 静默恢复全部字段且不发事件", () => {
    const { canvas, rect, observer } = setup();
    const before = rect.captureState();
    const transaction = new AttributeTransaction(canvas, rect);

    transaction.set(rect, { fill: "red", x: 99 });
    transaction.rollback();

    expect(rect.captureState()).toEqual(before);
    expect(observer.operations()).toEqual([]);
    expect(transaction.isCommitted()).toBe(false);
  });

  it("undo 恢复并通知一次；未提交时 undo 抛错", () => {
    const { canvas, rect, observer } = setup();
    const before = rect.captureState();
    const transaction = new AttributeTransaction(canvas, rect);

    expect(() => transaction.undo()).toThrow(/尚未执行/);

    transaction.set(rect, { fill: "red" });
    transaction.commit();
    transaction.undo();

    expect(rect.captureState()).toEqual(before);
    expect(observer.operations()).toEqual(["set", "set"]);
  });

  it("同一子部件多次 set 只记录首次快照", () => {
    const { canvas, rect } = setup();
    const before = rect.captureState();
    const transaction = new AttributeTransaction(canvas, rect);

    transaction.set(rect, { fill: "red" });
    transaction.set(rect, { fill: "blue" });
    transaction.rollback();

    expect(rect.captureState()).toEqual(before);
  });
});
