import { BaseCommandHandler } from "./BaseCommandHandler";
import { BringToFrontCommand } from "../../../command/BringToFrontCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** front：移到同级最前。 */
export class FrontCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "front";
  }

  getHelp(): readonly string[] {
    return ["  front <名称> | back <名称>       移到同级最前 / 最后"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "front <名称>");
    return this.request(
      new BringToFrontCommand(
        context.canvas,
        this.requireShape(context, invocation.args[0]),
      ),
    );
  }
}
