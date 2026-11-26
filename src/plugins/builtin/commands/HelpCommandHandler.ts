import { BaseCommandHandler } from "./BaseCommandHandler";
import { HelpCommand } from "../../../command/HelpCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** help：从注册表聚合帮助行。 */
export class HelpCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "help";
  }

  getHelp(): readonly string[] {
    return ["  help                             显示本帮助"];
  }

  requiresDocument(): boolean {
    return false;
  }

  create(_invocation: CommandInvocation, context: CommandContext): CommandRequest {
    return this.request(
      new HelpCommand(context.commands, context.output),
      "direct",
    );
  }
}
