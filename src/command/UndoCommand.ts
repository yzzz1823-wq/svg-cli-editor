import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import type { CommandManager } from "./CommandManager";
import type { EchoSilencer } from "../io/EchoSilencer";
import type { OutputWriter } from "../io/OutputWriter";

/** undo：回退最近一次可撤销命令；CLI 层负责静默内部回显。 */
export class UndoCommand extends BaseCommand {
  constructor(
    private readonly manager: CommandManager,
    private readonly output: OutputWriter,
    private readonly echo: EchoSilencer | null,
  ) {
    super("undo");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    const command = this.quietly(() => this.manager.undo());
    this.output.writeLine(`已撤销 ${command.getName()}`);
  }

  undo(): void {
    throw new CommandError("undo 命令本身不支持撤销");
  }

  private quietly<T>(task: () => T): T {
    return this.echo === null ? task() : this.echo.silenced(task);
  }
}
