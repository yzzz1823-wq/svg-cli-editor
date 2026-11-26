import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import type { CommandRegistry } from "../extension/CommandRegistry";
import type { OutputWriter } from "../io/OutputWriter";

/** help：从命令注册表聚合帮助文本。 */
export class HelpCommand extends BaseCommand {
  constructor(
    private readonly registry: CommandRegistry,
    private readonly output: OutputWriter,
  ) {
    super("help");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    this.output.writeLine(
      ["可用命令：", ...this.registry.getHelpLines()].join("\n"),
    );
  }

  undo(): void {
    throw new CommandError("help 是显示类命令，不支持撤销");
  }
}
