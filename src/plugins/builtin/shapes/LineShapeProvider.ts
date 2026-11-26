import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import { Line } from "../../../shapes/Line";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 线段：x1/y1/x2/y2，create 可选 stroke。 */
export class LineShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "line";
  }

  getCreateNames(): readonly string[] {
    return ["line"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requirePositionalCount(
      request.args,
      4,
      5,
      "create line <名称> <x1> <y1> <x2> <y2> [stroke]",
    );
    const [x1, y1, x2, y2, stroke] = request.args;
    const attributes: Record<string, string> = {
      x1: this.numericText(x1, "x1"),
      y1: this.numericText(y1, "y1"),
      x2: this.numericText(x2, "x2"),
      y2: this.numericText(y2, "y2"),
    };
    let style: ShapeStyle = { ...DEFAULT_SHAPE_STYLE };
    if (stroke !== undefined) {
      style = { ...style, stroke: stroke === "none" ? null : stroke };
    }
    return this.build(request.name, attributes, style, "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "line";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    _textContent: string,
  ): Shape {
    return new Line(
      name,
      this.numberAttribute(attributes, "x1"),
      this.numberAttribute(attributes, "y1"),
      this.numberAttribute(attributes, "x2"),
      this.numberAttribute(attributes, "y2"),
      style,
      attributes,
    );
  }
}
