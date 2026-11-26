import { BaseCommandHandler } from "./BaseCommandHandler";
import { CliError } from "../../../errors/CliError";
import { UngroupCommand } from "../../../command/UngroupCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** ungroup：解散非顶层分组。 */
export class UngroupCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "ungroup";
  }

  getHelp(): readonly string[] {
    return ["  ungroup <组名>                   解散分组"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "ungroup <组名>");
    const group = this.requireGroup(context, invocation.args[0]);
    if (group.getParent() === context.canvas.getRoot()) {
      throw new CliError(`cannot ungroup top-level container: ${group.getName()}`);
    }
    return this.request(new UngroupCommand(context.canvas, group));
  }
}
