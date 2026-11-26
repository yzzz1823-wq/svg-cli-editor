import { AttributeHandlerRegistry } from "../../extension/AttributeHandlerRegistry";
import { CommandRegistry } from "../../extension/CommandRegistry";
import { ShapeRegistry } from "../../extension/ShapeRegistry";
import { TreeDecoratorRegistry } from "../../extension/TreeDecoratorRegistry";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import { AddCommandHandler } from "./commands/AddCommandHandler";
import { AddToContainerCommandHandler } from "./commands/AddToContainerCommandHandler";
import { BackCommandHandler } from "./commands/BackCommandHandler";
import { CanvasCommandHandler } from "./commands/CanvasCommandHandler";
import { CreateCommandHandler } from "./commands/CreateCommandHandler";
import { DeleteCommandHandler } from "./commands/DeleteCommandHandler";
import { ExitCommandHandler } from "./commands/ExitCommandHandler";
import { FrontCommandHandler } from "./commands/FrontCommandHandler";
import { GroupCommandHandler } from "./commands/GroupCommandHandler";
import { HelpCommandHandler } from "./commands/HelpCommandHandler";
import { InitCommandHandler } from "./commands/InitCommandHandler";
import { MoveCommandHandler } from "./commands/MoveCommandHandler";
import { ReadCommandHandler } from "./commands/ReadCommandHandler";
import { SaveCommandHandler } from "./commands/SaveCommandHandler";
import { ScaleCommandHandler } from "./commands/ScaleCommandHandler";
import { SetCommandHandler } from "./commands/SetCommandHandler";
import { ShowCommandHandler } from "./commands/ShowCommandHandler";
import { TreeCommandHandler } from "./commands/TreeCommandHandler";
import { UndoRedoCommandHandler } from "./commands/UndoRedoCommandHandler";
import { UngroupCommandHandler } from "./commands/UngroupCommandHandler";

/** Phase 1 的全部内建命令，按帮助文本顺序注册。 */
export class BuiltinCommandPlugin implements Plugin {
  getName(): string {
    return "builtin-commands";
  }

  activate(context: PluginContext): void {
    context.commands.register(new InitCommandHandler());
    context.commands.register(new CanvasCommandHandler());
    context.commands.register(new CreateCommandHandler());
    context.commands.register(new DeleteCommandHandler());
    context.commands.register(new MoveCommandHandler());
    context.commands.register(new ScaleCommandHandler());
    context.commands.register(new SetCommandHandler());
    context.commands.register(new GroupCommandHandler());
    context.commands.register(new UngroupCommandHandler());
    context.commands.register(new AddToContainerCommandHandler());
    context.commands.register(new FrontCommandHandler());
    context.commands.register(new BackCommandHandler());
    context.commands.register(new ShowCommandHandler());
    context.commands.register(new TreeCommandHandler());
    context.commands.register(new HelpCommandHandler());
    context.commands.register(new UndoRedoCommandHandler());
    context.commands.register(new SaveCommandHandler());
    context.commands.register(new ReadCommandHandler());
    context.commands.register(new ExitCommandHandler());
    context.commands.register(new AddCommandHandler());
  }
}

/** 仅装配内建命令的注册表，供兼容适配器与测试使用。 */
export function createBuiltinCommandRegistry(): CommandRegistry {
  const registry = new CommandRegistry();
  const context: PluginContext = {
    shapes: new ShapeRegistry(),
    commands: registry,
    decorators: new TreeDecoratorRegistry(),
    attributes: new AttributeHandlerRegistry(),
  };
  new BuiltinCommandPlugin().activate(context);
  return registry;
}
