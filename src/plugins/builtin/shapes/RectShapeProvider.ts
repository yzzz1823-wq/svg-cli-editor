import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import { Rect } from "../../../shapes/Rect";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 矩形：x/y/width/height，create 可选 fill。 */
export class RectShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "rect";
  }

  getCreateNames(): readonly string[] {
    return ["rect"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requirePositionalCount(
      request.args,
      4,
      5,
      "create rect <名称> <x> <y> <宽> <高> [fill]",
    );
    const [x, y, width, height, fill] = request.args;
    const attributes: Record<string, string> = {
      x: this.numericText(x, "x"),
      y: this.numericText(y, "y"),
      width: this.numericText(width, "宽度"),
      height: this.numericText(height, "高度"),
    };
    let style: ShapeStyle = { ...DEFAULT_SHAPE_STYLE };
    if (fill !== undefined) {
      style = { ...style, fill };
    }
    return this.build(request.name, attributes, style, "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "rect";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    _textContent: string,
  ): Shape {
    return new Rect(
      name,
      this.numberAttribute(attributes, "x"),
      this.numberAttribute(attributes, "y"),
      this.numberAttribute(attributes, "width"),
      this.numberAttribute(attributes, "height"),
      style,
      attributes,
    );
  }
}
