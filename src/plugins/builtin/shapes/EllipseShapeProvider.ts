import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import { Ellipse } from "../../../shapes/Ellipse";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 椭圆：cx/cy/rx/ry，create 可选 fill。 */
export class EllipseShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "ellipse";
  }

  getCreateNames(): readonly string[] {
    return ["ellipse"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requirePositionalCount(
      request.args,
      4,
      5,
      "create ellipse <名称> <cx> <cy> <rx> <ry> [fill]",
    );
    const [cx, cy, rx, ry, fill] = request.args;
    const attributes: Record<string, string> = {
      cx: this.numericText(cx, "cx"),
      cy: this.numericText(cy, "cy"),
      rx: this.numericText(rx, "rx"),
      ry: this.numericText(ry, "ry"),
    };
    let style: ShapeStyle = { ...DEFAULT_SHAPE_STYLE };
    if (fill !== undefined) {
      style = { ...style, fill };
    }
    return this.build(request.name, attributes, style, "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "ellipse";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    _textContent: string,
  ): Shape {
    return new Ellipse(
      name,
      this.numberAttribute(attributes, "cx"),
      this.numberAttribute(attributes, "cy"),
      this.numberAttribute(attributes, "rx"),
      this.numberAttribute(attributes, "ry"),
      style,
      attributes,
    );
  }
}
