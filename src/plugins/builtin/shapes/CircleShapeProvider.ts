import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import { Circle } from "../../../shapes/Circle";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 圆：cx/cy/r，create 可选 fill。 */
export class CircleShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "circle";
  }

  getCreateNames(): readonly string[] {
    return ["circle"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requirePositionalCount(
      request.args,
      3,
      4,
      "create circle <名称> <cx> <cy> <半径> [fill]",
    );
    const [cx, cy, radius, fill] = request.args;
    const attributes: Record<string, string> = {
      cx: this.numericText(cx, "cx"),
      cy: this.numericText(cy, "cy"),
      r: this.numericText(radius, "半径"),
    };
    let style: ShapeStyle = { ...DEFAULT_SHAPE_STYLE };
    if (fill !== undefined) {
      style = { ...style, fill };
    }
    return this.build(request.name, attributes, style, "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "circle";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    _textContent: string,
  ): Shape {
    return new Circle(
      name,
      this.numberAttribute(attributes, "cx"),
      this.numberAttribute(attributes, "cy"),
      this.numberAttribute(attributes, "r"),
      style,
      attributes,
    );
  }
}
