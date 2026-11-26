import { CliError } from "../../errors/CliError";
import { StatsCommand } from "./StatsCommand";
import type { CommandContext } from "../../extension/CommandContext";
import type { CommandHandler } from "../../extension/CommandHandler";
import type { CommandInvocation } from "../../extension/CommandInvocation";
import type { CommandRequest } from "../../extension/CommandRequest";

/** stats：只读查询当前文档的图形统计。 */
export class StatsCommandHandler implements CommandHandler {
  getName(): string {
    return "stats";
  }

  getAliases(): readonly string[] {
    return [];
  }

  getHelp(): readonly string[] {
    return ["  stats                            统计当前文档的图形数量与分布"];
  }

  requiresDocument(): boolean {
    return true;
  }

  create(
    invocation: CommandInvocation,
    context: CommandContext,
  ): CommandRequest {
    if (invocation.args.length !== 0) {
      throw new CliError("用法：stats");
    }
    return {
      command: new StatsCommand(context.canvas.getRoot(), context.output),
      execution: "direct",
      endsSession: false,
    };
  }
}
