import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import { Group } from "../../../shapes/Group";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";
import { BaseShapeProvider } from "./BaseShapeProvider";

/** 分组：create g 只接受空参数；add 兼容 g/svg 标签；读回 svg/g。 */
export class GroupShapeProvider extends BaseShapeProvider {
  getShapeName(): string {
    return "g";
  }

  getCreateNames(): readonly string[] {
    return ["g"];
  }

  getAddNames(): readonly string[] {
    return ["g", "svg"];
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    this.requireExactCount(request.args, 0, "用法：create g <名称>");
    return this.build(request.name, {}, { ...DEFAULT_SHAPE_STYLE }, "");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "svg" || request.tag === "g";
  }

  protected build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    _textContent: string,
  ): Shape {
    return new Group(name, style, attributes);
  }
}
