import { BaseCommandHandler } from "./BaseCommandHandler";
import { CanvasCommand } from "../../../command/CanvasCommand";
import { CanvasInfoCommand } from "../../../command/CanvasInfoCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** canvas：无参显示尺寸；带两参调整画布。 */
export class CanvasCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "canvas";
  }

  getHelp(): readonly string[] {
    return ["  canvas [宽 高]                   无参查看尺寸；带参调整画布（保留图形）"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length === 0) {
      return this.request(
        new CanvasInfoCommand(context.canvas, context.output),
        "direct",
      );
    }
    this.requireArity(invocation, 2, "canvas <宽> <高>");
    return this.request(
      new CanvasCommand(
        context.canvas,
        this.integer(invocation.args[0], "画布宽度"),
        this.integer(invocation.args[1], "画布高度"),
      ),
    );
  }
}
