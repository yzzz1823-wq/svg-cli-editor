import { BaseCommandHandler } from "./BaseCommandHandler";
import { AddToContainerCommand } from "../../../command/AddToContainerCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** addto：把图形移入指定容器末尾。 */
export class AddToContainerCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "addto";
  }

  getHelp(): readonly string[] {
    return ["  addto <容器> <名称>              把图形移入指定分组末尾"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 2, "addto <容器> <名称>");
    return this.request(
      new AddToContainerCommand(
        context.canvas,
        this.requireShape(context, invocation.args[1]),
        this.requireContainer(context, invocation.args[0]),
      ),
    );
  }
}
