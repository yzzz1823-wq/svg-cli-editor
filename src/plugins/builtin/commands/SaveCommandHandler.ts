import { BaseCommandHandler } from "./BaseCommandHandler";
import { SaveCommand } from "../../../command/SaveCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** save：导出 SVG 文件；文档级、不可撤销。 */
export class SaveCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "save";
  }

  getHelp(): readonly string[] {
    return ["  save <路径>                      保存为 SVG 文件"];
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "save <路径>");
    return this.request(
      new SaveCommand(
        context.canvas,
        context.exportVisitor,
        context.fileWriter,
        invocation.args[0] ?? "",
      ),
    );
  }
}
