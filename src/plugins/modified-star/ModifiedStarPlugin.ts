import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import { ModifiedStarTreeDecorator } from "./ModifiedStarTreeDecorator";

/**
 * `modified-star` 可选插件：只登记一个树装饰器。
 *
 * 画布与保存事件通过可选的宿主服务注入；没有宿主时装饰器退化为“无标签”，
 * 插件的其余逻辑（注册、清单校验）仍可独立测试。
 */
export class ModifiedStarPlugin implements Plugin {
  public getName(): string {
    return "modified-star";
  }

  public activate(context: PluginContext): void {
    const decorator = new ModifiedStarTreeDecorator(
      context.host?.canvas ?? null,
      context.host?.saveEvents ?? null,
    );
    context.decorators.register(decorator);
    decorator.start();
  }
}

export default new ModifiedStarPlugin();
