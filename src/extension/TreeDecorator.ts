import type { Shape } from "../core/Shape";

/** 结构树行尾标签扩展点：返回 null/空串表示不追加。 */
export interface TreeDecorator {
  getName(): string;
  decorate(shape: Shape): string | null;
}
