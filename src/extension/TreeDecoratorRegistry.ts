import { PluginError } from "../errors/PluginError";
import type { Shape } from "../core/Shape";
import type { TreeDecorator } from "./TreeDecorator";

/** 结构树行尾标签注册表，按注册顺序拼接。 */
export class TreeDecoratorRegistry {
  private readonly decorators: TreeDecorator[] = [];
  private readonly names = new Set<string>();

  register(decorator: TreeDecorator): void {
    const name = decorator.getName();
    if (this.names.has(name)) {
      throw new PluginError(`duplicate registration: decorator/${name}`);
    }
    this.names.add(name);
    this.decorators.push(decorator);
  }

  decorate(shape: Shape): string {
    const labels: string[] = [];
    for (const decorator of this.decorators) {
      const label = decorator.decorate(shape);
      if (label !== null && label.length > 0) {
        labels.push(label);
      }
    }
    return labels.join(" ");
  }

  getDecorators(): readonly TreeDecorator[] {
    return [...this.decorators];
  }
}
