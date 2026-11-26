import type { Shape } from "../core/Shape";

/** 结构树行尾标签扩展点：返回 null/空串表示不追加。 */
export interface TreeDecorator {
  getName(): string;
  decorate(shape: Shape): string | null;
  /** 可选的生命周期钩子：注销时释放观察者、订阅等外部资源。 */
  dispose?(): void;
}
