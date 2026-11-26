import { Canvas } from "../../src/core/Canvas";
import { DefaultContainerFactory } from "../../src/core/DefaultContainerFactory";
import { Group } from "../../src/shapes/Group";
import { Rect } from "../../src/shapes/Rect";
import { TreeDecoratorRegistry } from "../../src/extension/TreeDecoratorRegistry";
import { TreeRenderVisitor } from "../../src/visitor/TreeRenderVisitor";
import type { Shape } from "../../src/core/Shape";
import type { TreeDecorator } from "../../src/extension/TreeDecorator";

class SuffixDecorator implements TreeDecorator {
  constructor(
    private readonly name: string,
    private readonly suffix: string,
    private readonly matches: (shape: Shape) => boolean = () => true,
  ) {}

  getName(): string {
    return this.name;
  }

  decorate(shape: Shape): string | null {
    return this.matches(shape) ? this.suffix : null;
  }
}

function createCanvas(): Canvas {
  const canvas = new Canvas(new DefaultContainerFactory());
  canvas.init(800, 600);
  return canvas;
}

describe("TreeDecoratorRegistry", () => {
  it("按注册顺序拼接非空标签，没有标签时返回空串", () => {
    const registry = new TreeDecoratorRegistry();
    registry.register(new SuffixDecorator("star", "*", (shape) => shape.getTag() === "rect"));
    registry.register(new SuffixDecorator("box", "(box)", (shape) => shape.getTag() === "g"));
    registry.register(new SuffixDecorator("empty", ""));

    expect(registry.decorate(new Rect("r1", 0, 0, 1, 1))).toBe("*");
    expect(registry.decorate(new Group("g1"))).toBe("(box)");
    expect(registry.getDecorators()).toHaveLength(3);
  });

  it("重复的标签名被拒绝", () => {
    const registry = new TreeDecoratorRegistry();
    registry.register(new SuffixDecorator("star", "*"));
    expect(() => registry.register(new SuffixDecorator("star", "**"))).toThrow(
      /duplicate registration: decorator\/star/,
    );
  });

  it("渲染器在无标签时逐字节不变，有标签时只在行尾追加", () => {
    const canvas = createCanvas();
    const group = new Group("g1");
    group.append(new Rect("r1", 0, 0, 10, 10));
    canvas.addShape(group);
    canvas.addShape(new Rect("r2", 0, 0, 20, 20));

    const plain = new TreeRenderVisitor().render(canvas);
    expect(plain).toBe(
      ["svg 800x600", "├─ g1 [g]", "│  └─ r1 [rect]", "└─ r2 [rect]"].join("\n"),
    );
    expect(new TreeRenderVisitor(new TreeDecoratorRegistry()).render(canvas)).toBe(plain);

    const registry = new TreeDecoratorRegistry();
    registry.register(new SuffixDecorator("star", "*", (shape) => shape.getName() === "r1"));
    registry.register(new SuffixDecorator("box", "(box)", (shape) => shape.getName() === "g1"));

    expect(new TreeRenderVisitor(registry).render(canvas)).toBe(
      ["svg 800x600", "├─ g1 [g] (box)", "│  └─ r1 [rect] *", "└─ r2 [rect]"].join("\n"),
    );
  });
});
