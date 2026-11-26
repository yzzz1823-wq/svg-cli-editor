import { BoxAttributeHandler } from "./BoxAttributeHandler";
import { BoxShapeProvider } from "./BoxShapeProvider";
import { BoxTreeDecorator } from "./BoxTreeDecorator";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import type { PluginOptions } from "../../extension/Plugin";

/** box 复合图形的插件入口，集中注册三个扩展点。 */
export class BoxPlugin implements Plugin {
  getName(): string {
    return "box";
  }

  activate(context: PluginContext, _options?: PluginOptions): void {
    context.shapes.register(new BoxShapeProvider());
    context.decorators.register(new BoxTreeDecorator());
    context.attributes.register(new BoxAttributeHandler());
  }
}

const boxPlugin = new BoxPlugin();

export default boxPlugin;
