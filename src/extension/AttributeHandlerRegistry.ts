import { PluginError } from "../errors/PluginError";
import type { Shape } from "../core/Shape";
import type { AttributeHandler } from "./AttributeHandler";

interface RegisteredHandler {
  readonly handler: AttributeHandler;
  readonly order: number;
}

/**
 * 属性处理器注册表。
 *
 * 命中按 (priority desc, 注册序 asc) 排序；chain 继续累积，
 * 遇到 exclusive 即截断，保证不同插件组合规则可声明。
 */
export class AttributeHandlerRegistry {
  private readonly handlers: AttributeHandler[] = [];
  private readonly names = new Set<string>();

  register(handler: AttributeHandler): void {
    const name = handler.getName();
    if (this.names.has(name)) {
      throw new PluginError(`duplicate registration: attribute/${name}`);
    }
    this.names.add(name);
    this.handlers.push(handler);
  }

  /** 移除某个属性处理器；不存在时静默返回。 */
  unregister(handler: AttributeHandler): void {
    const index = this.handlers.indexOf(handler);
    if (index < 0) {
      return;
    }
    this.handlers.splice(index, 1);
    this.names.delete(handler.getName());
  }

  resolve(target: Shape, attribute: string): readonly AttributeHandler[] {
    const matched: RegisteredHandler[] = [];
    this.handlers.forEach((handler, order) => {
      if (handler.handles(target, attribute)) {
        matched.push({ handler, order });
      }
    });
    matched.sort((left, right) => {
      const byPriority = right.handler.getPriority() - left.handler.getPriority();
      return byPriority !== 0 ? byPriority : left.order - right.order;
    });

    const selected: AttributeHandler[] = [];
    for (const { handler } of matched) {
      selected.push(handler);
      if (handler.getComposition() === "exclusive") {
        break;
      }
    }
    return selected;
  }

  getHandlers(): readonly AttributeHandler[] {
    return [...this.handlers];
  }
}
