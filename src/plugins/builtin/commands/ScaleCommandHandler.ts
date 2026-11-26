import { BaseCommandHandler } from "./BaseCommandHandler";
import { ScaleShapeCommand } from "../../../command/ScaleShapeCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** scale：以原点为基准缩放。 */
export class ScaleCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "scale";
  }

  getHelp(): readonly string[] {
    return ["  scale <名称> <系数>              以原点为基准缩放（系数须 > 0）"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 2, "scale <名称> <系数>");
    const factor = this.number(invocation.args[1] ?? "", "缩放系数");
    return this.request(
      new ScaleShapeCommand(
        context.canvas,
        this.requireShape(context, invocation.args[0]),
        factor,
      ),
    );
  }
}
