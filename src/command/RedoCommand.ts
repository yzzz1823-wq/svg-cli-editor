import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import type { CommandManager } from "./CommandManager";
import type { EchoSilencer } from "../io/EchoSilencer";
import type { OutputWriter } from "../io/OutputWriter";

/** redo：重做最近一次撤销；CLI 层负责静默内部回显。 */
export class RedoCommand extends BaseCommand {
  constructor(
    private readonly manager: CommandManager,
    private readonly output: OutputWriter,
    private readonly echo: EchoSilencer | null,
  ) {
    super("redo");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    const command = this.quietly(() => this.manager.redo());
    this.output.writeLine(`已重做 ${command.getName()}`);
  }

  undo(): void {
    throw new CommandError("redo 命令本身不支持撤销");
  }

  private quietly<T>(task: () => T): T {
    return this.echo === null ? task() : this.echo.silenced(task);
  }
}
