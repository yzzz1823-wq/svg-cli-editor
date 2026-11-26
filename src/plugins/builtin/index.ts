import { BuiltinCommandPlugin } from "./BuiltinCommandPlugin";
import { BuiltinShapePlugin } from "./BuiltinShapePlugin";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import type { PluginOptions } from "../../extension/Plugin";

/** 内置能力的统一入口：顺序与 Phase 1 的 help 输出保持一致。 */
export class BuiltinCompositePlugin implements Plugin {
  private readonly shapes = new BuiltinShapePlugin();
  private readonly commands = new BuiltinCommandPlugin();

  getName(): string {
    return "builtin";
  }

  activate(context: PluginContext, _options?: PluginOptions): void {
    this.shapes.activate(context);
    this.commands.activate(context);
  }
}

const builtinPlugin = new BuiltinCompositePlugin();

export { BuiltinCommandPlugin, BuiltinShapePlugin };
export default builtinPlugin;
