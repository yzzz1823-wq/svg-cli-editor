import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import { TreeRenderVisitor } from "../visitor/TreeRenderVisitor";
import type { Canvas } from "../core/Canvas";
import type { OutputWriter } from "../io/OutputWriter";
import type { TreeDecoratorRegistry } from "../extension/TreeDecoratorRegistry";

/** tree：只读渲染文档结构，可附加装饰器行尾标签。 */
export class TreeCommand extends BaseCommand {
  constructor(
    private readonly canvas: Canvas,
    private readonly decorators: TreeDecoratorRegistry,
    private readonly output: OutputWriter,
  ) {
    super("tree");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    const renderer = new TreeRenderVisitor(this.decorators);
    this.output.writeLine(renderer.render(this.canvas));
  }

  undo(): void {
    throw new CommandError("tree 是显示类命令，不支持撤销");
  }
}
