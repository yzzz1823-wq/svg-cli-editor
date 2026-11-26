import { BaseCommandHandler } from "./BaseCommandHandler";
import { ExitCommand } from "../../../command/ExitCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** exit/quit：结束 REPL。 */
export class ExitCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "exit";
  }

  getAliases(): readonly string[] {
    return ["quit"];
  }

  getHelp(): readonly string[] {
    return ["  exit                             退出"];
  }

  requiresDocument(): boolean {
    return false;
  }

  create(_invocation: CommandInvocation, context: CommandContext): CommandRequest {
    return this.request(new ExitCommand(context.output), "direct", true);
  }
}
