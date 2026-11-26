import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import type { OutputWriter } from "../io/OutputWriter";

/** exit/quit：输出告别语并请求结束 REPL。 */
export class ExitCommand extends BaseCommand {
  constructor(private readonly output: OutputWriter) {
    super("exit");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    this.output.writeLine("再见");
  }

  undo(): void {
    throw new CommandError("exit 命令不修改文档，无需撤销");
  }
}
