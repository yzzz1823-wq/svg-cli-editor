import type { ShapeStyle } from "../core/ShapeStyle";
import type { SvgAttributes } from "../core/SvgAttributes";

/** SVG 标签读回请求：由解析器在创建图形前提供。 */
export interface ShapeReadRequest {
  readonly tag: string;
  readonly name: string;
  readonly attributes: SvgAttributes;
  readonly style: ShapeStyle;
  readonly textContent: string;
}
