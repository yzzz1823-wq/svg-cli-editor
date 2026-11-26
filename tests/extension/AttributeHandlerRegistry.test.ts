import { AttributeHandlerRegistry } from "../../src/extension/AttributeHandlerRegistry";
import { Group } from "../../src/shapes/Group";
import { Rect } from "../../src/shapes/Rect";
import type { AttributeAssignment } from "../../src/extension/AttributeAssignment";
import type { AttributeComposition } from "../../src/extension/AttributeComposition";
import type { AttributeHandler } from "../../src/extension/AttributeHandler";
import type { AttributeTransaction } from "../../src/extension/AttributeTransaction";
import type { Shape } from "../../src/core/Shape";

class FakeHandler implements AttributeHandler {
  applies = 0;

  constructor(
    private readonly name: string,
    private readonly priority: number,
    private readonly composition: AttributeComposition,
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

  apply(_target: Shape, _assignment: AttributeAssignment, _transaction: AttributeTransaction): void {
    this.applies += 1;
  }
}

describe("AttributeHandlerRegistry", () => {
  it("按优先级降序、注册序升序选择，并在 exclusive 处截断", () => {
    const registry = new AttributeHandlerRegistry();
    const low = new FakeHandler("low", 0, "chain");
    const high = new FakeHandler("high", 10, "chain");
    const stop = new FakeHandler("stop", 5, "exclusive");
    registry.register(low);
    registry.register(high);
    registry.register(stop);

    expect(registry.resolve(new Rect("r1", 0, 0, 1, 1), "fill")).toEqual([high, stop]);
    expect(registry.getHandlers()).toEqual([low, high, stop]);
  });

  it("没有命中或属性不同时返回空数组", () => {
    const registry = new AttributeHandlerRegistry();
    registry.register(new FakeHandler("fill", 0, "chain"));

    expect(registry.resolve(new Group("g1"), "fill")).toHaveLength(1);
    expect(registry.resolve(new Rect("r1", 0, 0, 1, 1), "stroke")).toEqual([]);
  });

  it("重复的 handler 名被拒绝", () => {
    const registry = new AttributeHandlerRegistry();
    registry.register(new FakeHandler("box", 0, "chain"));
    expect(() => registry.register(new FakeHandler("box", 1, "chain"))).toThrow(
      /duplicate registration: attribute\/box/,
    );
  });
});
