import { BaseCommandHandler } from "./BaseCommandHandler";
import { ShowCommand } from "../../../command/ShowCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** show：只读显示单个图形明细。 */
export class ShowCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "show";
  }

  getHelp(): readonly string[] {
    return ["  show <名称>                      显示单个图形的属性明细"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "show <名称>");
    return this.request(
      new ShowCommand(this.requireShape(context, invocation.args[0]), context.output),
      "direct",
    );
  }
}
