import { BaseCommandHandler } from "./BaseCommandHandler";
import { CliError } from "../../../errors/CliError";
import { CanvasCommand } from "../../../command/CanvasCommand";
import { InitCommand } from "../../../command/InitCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** init：无参新建文档；带两参调整画布。 */
export class InitCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "init";
  }

  getHelp(): readonly string[] {
    return ["  init [宽 高]                     新建文档（默认 800×600）"];
  }

  requiresDocument(): boolean {
    return false;
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length === 0) {
      return this.request(new InitCommand(context.canvas));
    }
    if (invocation.args.length === 2) {
      return this.request(
        new CanvasCommand(
          context.canvas,
          this.integer(invocation.args[0], "画布宽度"),
          this.integer(invocation.args[1], "画布高度"),
        ),
      );
    }
    throw new CliError("用法：init [宽 高]");
  }
}
