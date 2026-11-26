import { BaseCommandHandler } from "./BaseCommandHandler";
import { TreeCommand } from "../../../command/TreeCommand";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";

/** tree：只读渲染文档树，行尾标签由装饰器注册表提供。 */
export class TreeCommandHandler extends BaseCommandHandler {
  getName(): string {
    return "tree";
  }

  getHelp(): readonly string[] {
    return ["  tree                             打印文档树"];
  }

  create(_invocation: CommandInvocation, context: CommandContext): CommandRequest {
    return this.request(
      new TreeCommand(context.canvas, context.decorators, context.output),
      "direct",
    );
  }
}
