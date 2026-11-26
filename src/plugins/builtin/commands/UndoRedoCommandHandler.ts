import { BaseCommandHandler } from "./BaseCommandHandler";
import { RedoCommand } from "../../../command/RedoCommand";
import { UndoCommand } from "../../../command/UndoCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** undo/redo：共享同一处理器，按 verb 选择命令。 */
export class UndoRedoCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "undo";
  }

  getAliases(): readonly string[] {
    return ["redo"];
  }

  getHelp(): readonly string[] {
    return ["  undo | redo                      撤销 / 重做"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    const command =
      invocation.verb === "redo"
        ? new RedoCommand(context.manager, context.output, context.echo)
        : new UndoCommand(context.manager, context.output, context.echo);
    return this.request(command, "direct");
  }
}
