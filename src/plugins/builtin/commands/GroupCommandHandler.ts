import { BaseCommandHandler } from "./BaseCommandHandler";
import { CliError } from "../../../errors/CliError";
import { GroupCommand } from "../../../command/GroupCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** group：组合至少两个同级节点。 */
export class GroupCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "group";
  }

  getHelp(): readonly string[] {
    return ["  group <组名> <名称1> <名称2> ... 组合（至少两个节点）"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length < 3) {
      throw new CliError("用法：group <组名> <名称1> <名称2> ...（至少两个节点）");
    }
    const groupName = invocation.args[0] ?? "";
    const children = invocation.args
      .slice(1)
      .map((name) => this.requireShape(context, name));
    return this.request(new GroupCommand(context.canvas, children, groupName));
  }
}
