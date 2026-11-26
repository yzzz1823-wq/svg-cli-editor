import { BaseCommandHandler } from "./BaseCommandHandler";
import { RemoveShapeCommand } from "../../../command/RemoveShapeCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** delete/remove：删除已存在图形。 */
export class DeleteCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "delete";
  }

  getAliases(): readonly string[] {
    return ["remove"];
  }

  getHelp(): readonly string[] {
    return ["  delete <名称>                    删除图形"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, `${invocation.verb} <名称>`);
    return this.request(
      new RemoveShapeCommand(
        context.canvas,
        this.requireShape(context, invocation.args[0]),
      ),
    );
  }
}
