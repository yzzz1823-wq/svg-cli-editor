import { BaseCommandHandler } from "./BaseCommandHandler";
import { ReadCommand } from "../../../command/ReadCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** read：从 SVG 文件载入文档；文档级、不可撤销。 */
export class ReadCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "read";
  }

  getHelp(): readonly string[] {
    return ["  read <路径>                      读取 SVG 文件"];
  }

  requiresDocument(): boolean {
    return false;
  }

  create(invocation: CommandInvocation, context: CommandContext): CommandRequest {
    this.requireArity(invocation, 1, "read <路径>");
    return this.request(
      new ReadCommand(
        context.canvas,
        context.reader,
        invocation.args[0] ?? "",
        context.output,
      ),
    );
  }
}
