import { BaseCommandHandler } from "./BaseCommandHandler";
import { TranslateShapeCommand } from "../../../command/TranslateShapeCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** move/translate：先校验数字，再定位图形。 */
export class MoveCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "move";
  }

  getAliases(): readonly string[] {
    return ["translate"];
  }

  getHelp(): readonly string[] {
    return ["  move <名称> <dx> <dy>            平移图形"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 3, `${invocation.verb} <名称> <dx> <dy>`);
    const dx = this.number(invocation.args[1] ?? "", "dx");
    const dy = this.number(invocation.args[2] ?? "", "dy");
    return this.request(
      new TranslateShapeCommand(
        context.canvas,
        this.requireShape(context, invocation.args[0]),
        dx,
        dy,
      ),
    );
  }
}
