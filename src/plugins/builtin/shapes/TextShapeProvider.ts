import { Text } from "../../../shapes/Text";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 文本：x/y/content。 */
export class TextShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "text";
  }

  getCreateNames(): readonly string[] {
    return ["text"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requireExactCount(
      request.args,
      3,
      '用法：create text <名称> <x> <y> "内容"',
    );
    const [x, y, content] = request.args;
    const attributes: Record<string, string> = {
      x: this.numericText(x, "x"),
      y: this.numericText(y, "y"),
    };
    return this.build(request.name, attributes, undefined, content ?? "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "text";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle | undefined,
    textContent: string,
  ): Shape {
    return new Text(
      name,
      this.numberAttribute(attributes, "x"),
      this.numberAttribute(attributes, "y"),
      textContent,
      style,
      attributes,
    );
  }
}
