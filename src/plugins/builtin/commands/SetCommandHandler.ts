import { BaseCommandHandler } from "./BaseCommandHandler";
import { AttributePatchParser } from "../../../command/AttributePatchParser";
import { CliError } from "../../../errors/CliError";
import { SetAttributeCommand } from "../../../command/SetAttributeCommand";
import type { AttributeAssignment } from "../../../extension/AttributeAssignment";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** set：领域处理器优先；无处理器时回退 Phase 1 白名单补丁。 */
export class SetCommandHandler extends BaseCommandHandler {
  private readonly parser = new AttributePatchParser();

  getName(): string {
    return "set";
  }

  getHelp(): readonly string[] {
    return ["  set <名称> <属性> <值>           覆盖属性（几何/样式，名称不可改）"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length < 2) {
      throw new CliError(
        "用法：set <名称> <属性> <值>（或旧式 set <名称> <属性>=<值> ...）",
      );
    }

    if (!(invocation.args[1] ?? "").includes("=")) {
      if (invocation.args.length !== 3) {
        throw new CliError("用法：set <名称> <属性> <值>");
      }
      const shape = this.requireShape(context, invocation.args[0]);
      const attribute = invocation.args[1] ?? "";
      const value = invocation.args[2] ?? "";
      const handlers = context.attributes.resolve(shape, attribute);
      if (handlers.length > 0) {
        const assignment: AttributeAssignment = { attribute, value };
        return this.request(
          new SetAttributeCommand(context.canvas, shape, {}, {
            handlers: context.attributes,
            assignment,
          }),
        );
      }
      return this.request(
        new SetAttributeCommand(
          context.canvas,
          shape,
          this.parser.positional(attribute, value),
        ),
      );
    }

    const shape = this.requireShape(context, invocation.args[0]);
    return this.request(
      new SetAttributeCommand(
        context.canvas,
        shape,
        this.parser.fromPairs(invocation.args.slice(1)),
      ),
    );
  }
}
