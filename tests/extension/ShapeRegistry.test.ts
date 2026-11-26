import { DEFAULT_SHAPE_STYLE } from "../../src/core/ShapeStyle";
import { Group } from "../../src/shapes/Group";
import { Rect } from "../../src/shapes/Rect";
import { SvgParseError } from "../../src/errors/SvgParseError";
import { ShapeRegistry } from "../../src/extension/ShapeRegistry";
import { createBuiltinShapeRegistry } from "../../src/plugins/builtin/BuiltinShapePlugin";
import type { Shape } from "../../src/core/Shape";
import type { ShapeAttributeRequest } from "../../src/extension/ShapeAttributeRequest";
import type { ShapePositionalRequest } from "../../src/extension/ShapePositionalRequest";
import type { ShapeProvider } from "../../src/extension/ShapeProvider";
import type { ShapeReadRequest } from "../../src/extension/ShapeReadRequest";

class FakeProvider implements ShapeProvider {
  finalized: string[] = [];

  constructor(
    private readonly shapeName: string,
    private readonly priority = 0,
    private readonly canReadTag = "fake",
    private readonly label = "fake",
  ) {}

  getShapeName(): string {
    return this.shapeName;
  }

  getCreateNames(): readonly string[] {
    return [this.shapeName];
  }

  getAddNames(): readonly string[] {
    return [this.shapeName];
  }

  getPriority(): number {
    return this.priority;
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    return new Rect(request.name, 0, 0, 1, 1);
  }

  createFromAttributes(request: ShapeAttributeRequest): Shape {
    return new Rect(request.name, 0, 0, 1, 1);
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === this.canReadTag;
  }

  read(request: ShapeReadRequest): Shape {
    return new Rect(`${this.label}:${request.name}`, 0, 0, 1, 1);
  }

  finalizeRead(shape: Shape): void {
    this.finalized.push(shape.getName());
  }
}

describe("ShapeRegistry", () => {
  it("内置六种图形均可在 create/add/read 三个方向解析", () => {
    const registry = createBuiltinShapeRegistry();

    expect(registry.supportsCreate("rect")).toBe(true);
    expect(registry.supportsCreate("svg")).toBe(false);
    expect(registry.supportsAdd("svg")).toBe(true);

    const rect = registry.createFromPositional({
      type: "rect",
      name: "r1",
      args: ["0", "0", "10", "20"],
    });
    expect(rect).toBeInstanceOf(Rect);

    const circle = registry.createFromAttributes({
      type: "circle",
      name: "c1",
      pairs: ["cx=1", "cy=2", "radius=3", "fill=red"],
    });
    expect(circle.getTag()).toBe("circle");

    const group = registry.create("svg", "root", {}, DEFAULT_SHAPE_STYLE);
    expect(group).toBeInstanceOf(Group);
  });

  it("读回时按优先级选择 provider，并执行 finalizeRead", () => {
    const low = new FakeProvider("low", 0, "fake", "low");
    const high = new FakeProvider("high", 10, "fake", "high");
    const registry = new ShapeRegistry([low, high]);

    const shape = registry.create("fake", "n1", {}, DEFAULT_SHAPE_STYLE);
    expect(shape.getName()).toBe("high:n1");
    expect(low.finalized).toEqual([]);
    expect(high.finalized).toEqual([]);

    registry.finalizeRead(shape);
    expect(high.finalized).toEqual(["high:n1"]);
    expect(low.finalized).toEqual([]);
  });

  it("重复的规范名或 add/create 名被拒绝", () => {
    const registry = new ShapeRegistry([new FakeProvider("rect")]);
    expect(() => registry.register(new FakeProvider("rect"))).toThrow(
      /duplicate registration: shape\/rect/,
    );
  });

  it("未知类型在读回与创建时均抛 SvgParseError", () => {
    const registry = createBuiltinShapeRegistry();
    expect(() => registry.create("hexagon", "h1", {}, DEFAULT_SHAPE_STYLE)).toThrow(
      SvgParseError,
    );
    expect(() =>
      registry.createFromPositional({ type: "hexagon", name: "h1", args: [] }),
    ).toThrow(SvgParseError);
  });
});
