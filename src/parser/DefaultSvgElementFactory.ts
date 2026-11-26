import { createBuiltinShapeRegistry } from "../plugins/builtin/BuiltinShapePlugin";
import type { Shape } from "../core/Shape";
import type { ShapeStyle } from "../core/ShapeStyle";
import type { SvgAttributes } from "../core/SvgAttributes";
import type { ShapeRegistry } from "../extension/ShapeRegistry";
import type { SvgElementFactory } from "./SvgElementFactory";

/**
 * 兼容适配器：保留 Phase 1 的构造方式与 create 语义，
 * 实际标签分派已下沉到 ShapeRegistry / ShapeProvider。
 */
export class DefaultSvgElementFactory implements SvgElementFactory {
  private readonly registry: ShapeRegistry;

  constructor(registry: ShapeRegistry = createBuiltinShapeRegistry()) {
    this.registry = registry;
  }

  getRegistry(): ShapeRegistry {
    return this.registry;
  }

  create(
    tag: string,
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    textContent = "",
  ): Shape {
    return this.registry.create(tag, name, attributes, style, textContent);
  }

  finalizeRead(shape: Shape): void {
    this.registry.finalizeRead(shape);
  }
}
