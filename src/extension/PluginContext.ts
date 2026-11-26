import { AttributeHandlerRegistry } from "./AttributeHandlerRegistry";
import { CommandRegistry } from "./CommandRegistry";
import { ShapeRegistry } from "./ShapeRegistry";
import { TreeDecoratorRegistry } from "./TreeDecoratorRegistry";

/** 插件激活时可见的注册表集合；插件只能通过它登记能力。 */
export interface PluginContext {
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly decorators: TreeDecoratorRegistry;
  readonly attributes: AttributeHandlerRegistry;
}

/** 创建一套空的扩展点注册表；装配层负责随后激活插件。 */
export function createPluginContext(): PluginContext {
  return {
    shapes: new ShapeRegistry(),
    commands: new CommandRegistry(),
    decorators: new TreeDecoratorRegistry(),
    attributes: new AttributeHandlerRegistry(),
  };
}
