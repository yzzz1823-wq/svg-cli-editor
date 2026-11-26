import type { PluginContext } from "./PluginContext";

/** 插件入口：以类/实例实现，activation 只做注册，不依赖宿主装配。 */
export interface Plugin {
  getName(): string;
  activate(context: PluginContext): void;
}
