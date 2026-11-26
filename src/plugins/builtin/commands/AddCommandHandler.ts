import { BaseCommandHandler } from "./BaseCommandHandler";
import { AddShapeCommand } from "../../../command/AddShapeCommand";
import { CliError } from "../../../errors/CliError";
import { SvgParseError } from "../../../errors/SvgParseError";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** add：旧式 键=值 图形创建语法。 */
export class AddCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "add";
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length < 2) {
      throw new CliError("用法：add <类型> <名称> [属性=值 ...]");
    }
    const type = invocation.args[0] ?? "";
    const name = invocation.args[1] ?? "";
    try {
      const shape = context.shapes.createFromAttributes({
        type,
        name,
        pairs: invocation.args.slice(2),
      });
      return this.request(new AddShapeCommand(context.canvas, shape));
    } catch (error) {
      if (error instanceof SvgParseError) {
        throw new CliError(`无法创建 ${type}：${error.message}`);
      }
      throw error;
    }
  }
}
