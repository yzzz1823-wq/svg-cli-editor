import { BaseCommandHandler } from "./BaseCommandHandler";
import { SendToBackCommand } from "../../../command/SendToBackCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** back：移到同级最后。 */
export class BackCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "back";
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "back <名称>");
    return this.request(
      new SendToBackCommand(
        context.canvas,
        this.requireShape(context, invocation.args[0]),
      ),
    );
  }
}
