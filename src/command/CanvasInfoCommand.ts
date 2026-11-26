import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import type { Canvas } from "../core/Canvas";
import type { OutputWriter } from "../io/OutputWriter";

/** canvas 无参：只读输出当前画布尺寸。 */
export class CanvasInfoCommand extends BaseCommand {
  constructor(
    private readonly canvas: Canvas,
    private readonly output: OutputWriter,
  ) {
    super("canvas");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    this.output.writeLine(
      `canvas size: ${this.canvas.getWidth()}x${this.canvas.getHeight()}`,
    );
  }

  undo(): void {
    throw new CommandError("canvas 是文档级命令，不支持撤销");
  }
}
