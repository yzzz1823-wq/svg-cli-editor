import type { Shape } from "../core/Shape";
import type { ShapeAttributeRequest } from "./ShapeAttributeRequest";
import type { ShapePositionalRequest } from "./ShapePositionalRequest";
import type { ShapeReadRequest } from "./ShapeReadRequest";

/**
 * 图形类型扩展点：一种图形负责“从 CLI 参数创建”和“从 SVG 标签读回”。
 *
 * 实现者只能依赖内核公开领域抽象（Shape/SvgAttributes/ShapeStyle），
 * 不得依赖宿主装配或内部解析器实现。
 */
export interface ShapeProvider {
  /** 清单与文档使用的规范名（如 "g"、"rect"）。 */
  getShapeName(): string;
  /** `create` 接受的类型名。 */
  getCreateNames(): readonly string[];
  /** `add` 接受的类型名；Group 额外接受 "svg" 以保持 Phase 1 兼容。 */
  getAddNames(): readonly string[];
  /** 读回匹配优先级，大者先匹配；内建为 0。 */
  getPriority(): number;
  createFromPositional(request: ShapePositionalRequest): Shape;
  createFromAttributes(request: ShapeAttributeRequest): Shape;
  canRead(request: ShapeReadRequest): boolean;
  read(request: ShapeReadRequest): Shape;
  /** 子树构建完成后的可选校验（如 box 的必备子部件）。 */
  finalizeRead?(shape: Shape): void;
}
