import { AttributeHandlerRegistry } from "../../extension/AttributeHandlerRegistry";
import { CommandRegistry } from "../../extension/CommandRegistry";
import { ShapeRegistry } from "../../extension/ShapeRegistry";
import { TreeDecoratorRegistry } from "../../extension/TreeDecoratorRegistry";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import { CircleShapeProvider } from "./shapes/CircleShapeProvider";
import { EllipseShapeProvider } from "./shapes/EllipseShapeProvider";
import { GroupShapeProvider } from "./shapes/GroupShapeProvider";
import { LineShapeProvider } from "./shapes/LineShapeProvider";
import { RectShapeProvider } from "./shapes/RectShapeProvider";
import { TextShapeProvider } from "./shapes/TextShapeProvider";

/** 六个内建图形类型的默认插件。 */
export class BuiltinShapePlugin implements Plugin {
  getName(): string {
    return "builtin-shapes";
  }

  activate(context: PluginContext): void {
    context.shapes.register(new GroupShapeProvider());
    context.shapes.register(new RectShapeProvider());
    context.shapes.register(new CircleShapeProvider());
    context.shapes.register(new EllipseShapeProvider());
    context.shapes.register(new LineShapeProvider());
    context.shapes.register(new TextShapeProvider());
  }
}

/** 仅装配内建图形 provider 的注册表，供兼容适配器与测试使用。 */
export function createBuiltinShapeRegistry(): ShapeRegistry {
  const registry = new ShapeRegistry();
  const context: PluginContext = {
    shapes: registry,
    commands: new CommandRegistry(),
    decorators: new TreeDecoratorRegistry(),
    attributes: new AttributeHandlerRegistry(),
  };
  new BuiltinShapePlugin().activate(context);
  return registry;
}
