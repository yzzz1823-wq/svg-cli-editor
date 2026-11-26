import type { PluginContext } from "./PluginContext";

/** 配置装配时传给插件的只读选项；插件自行解释其中的字段。 */
export type PluginOptions = Readonly<Record<string, unknown>>;

/** 插件入口：以类/实例实现，activation 只做注册，不依赖宿主装配。 */
export interface Plugin {
  getName(): string;
  activate(context: PluginContext, options?: PluginOptions): void;
}
