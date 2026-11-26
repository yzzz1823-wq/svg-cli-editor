import type { AttributeHandlerRegistry } from "./AttributeHandlerRegistry";
import type { CommandRegistry } from "./CommandRegistry";
import type { ShapeRegistry } from "./ShapeRegistry";
import type { TreeDecoratorRegistry } from "./TreeDecoratorRegistry";

/** 插件激活时可见的注册表集合；插件只能通过它登记能力。 */
export interface PluginContext {
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly decorators: TreeDecoratorRegistry;
  readonly attributes: AttributeHandlerRegistry;
}
