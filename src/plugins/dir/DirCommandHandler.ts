import { CliError } from "../../errors/CliError";
import { DirCommand } from "./DirCommand";
import type { DirectoryReader } from "./DirectoryReader";
import type { CommandContext } from "../../extension/CommandContext";
import type { CommandHandler } from "../../extension/CommandHandler";
import type { CommandInvocation } from "../../extension/CommandInvocation";
import type { CommandRequest } from "../../extension/CommandRequest";

/** dir：无需打开文档即可列出当前工作目录。 */
export class DirCommandHandler implements CommandHandler {
  constructor(
    private readonly reader: DirectoryReader,
    private readonly currentDirectory: () => string,
  ) {}

  getName(): string {
    return "dir";
  }

  getAliases(): readonly string[] {
    return [];
  }

  getHelp(): readonly string[] {
    return ["  dir                              列出当前工作目录的内容"];
  }

  requiresDocument(): boolean {
    return false;
  }

  create(
    invocation: CommandInvocation,
    context: CommandContext,
  ): CommandRequest {
    if (invocation.args.length !== 0) {
      throw new CliError("用法：dir");
    }
    return {
      command: new DirCommand(
        this.currentDirectory(),
        this.reader,
        context.output,
      ),
      execution: "direct",
      endsSession: false,
    };
  }
}
