import { BaseCommandHandler } from "./BaseCommandHandler";
import { AddShapeCommand } from "../../../command/AddShapeCommand";
import { CliError } from "../../../errors/CliError";
import { SvgParseError } from "../../../errors/SvgParseError";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { Container } from "../../../core/Container";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** create：规范位置参数语法，支持可选 in <容器>。 */
export class CreateCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "create";
  }

  getHelp(): readonly string[] {
    return [
      "  create <类型> <名称> <参数...> [in <容器>]",
      "                                   新建图形（rect/circle/ellipse/line/text/g）",
    ];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    if (invocation.args.length < 2) {
      throw new CliError("用法：create <类型> <名称> [参数 ...] [in <容器名称>]");
    }
    const type = invocation.args[0] ?? "";
    const name = invocation.args[1] ?? "";
    if (!context.shapes.supportsCreate(type)) {
      throw new CliError(`unknown shape type: ${type} (is the plugin loaded?)`);
    }

    let params = invocation.args.slice(2);
    let parent: Container | null = null;
    if (params.length >= 2 && params[params.length - 2] === "in") {
      const containerName = params[params.length - 1] ?? "";
      parent = this.requireContainer(context, containerName);
      params = params.slice(0, params.length - 2);
    }

    try {
      const shape = context.shapes.createFromPositional({ type, name, args: params });
      return this.request(new AddShapeCommand(context.canvas, shape, parent));
    } catch (error) {
      if (error instanceof SvgParseError) {
        throw new CliError(`无法创建 ${type}：${error.message}`);
      }
      throw error;
    }
  }
}
