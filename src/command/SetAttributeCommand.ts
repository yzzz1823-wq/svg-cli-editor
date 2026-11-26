import { BaseCommand } from "./BaseCommand";
import { CommandError } from "../errors/CommandError";
import { AttributeTransaction } from "../extension/AttributeTransaction";
import type { AttributeAssignment } from "../extension/AttributeAssignment";
import type { AttributeHandlerRegistry } from "../extension/AttributeHandlerRegistry";
import type { AttributePatch } from "../core/AttributePatch";
import type { Canvas } from "../core/Canvas";
import type { Shape } from "../core/Shape";

export interface SetAttributeOptions {
  readonly handlers: AttributeHandlerRegistry;
  readonly assignment: AttributeAssignment;
}

/**
 * 把一份属性补丁绝对覆盖到图形上。
 *
 * 内核路径（无领域处理器）：执行前捕获完整快照，撤销时整体写回。
 * 扩展路径（有领域处理器）：所有修改在同一事务内完成；任一处理器抛错则
 * 回滚全部已写入字段，成功则只提交一个 undo 单元与一次 set 事件。
 */
export class SetAttributeCommand extends BaseCommand {
  private snapshot: AttributePatch | null = null;
  private transaction: AttributeTransaction | null = null;

  constructor(
    private readonly canvas: Canvas,
    private readonly shape: Shape,
    private readonly patch: AttributePatch,
    private readonly options: SetAttributeOptions | undefined = undefined,
  ) {
    super("set");
    if (options === undefined && Object.keys(patch).length === 0) {
      throw new CommandError("属性补丁至少需要一项");
    }
  }

  getName(): string {
    return "set";
  }

  execute(): void {
    if (this.options === undefined) {
      this.snapshot = this.shape.captureState();
      this.canvas.setShapeAttributes(this.shape, this.patch);
      return;
    }

    const handlers = this.options.handlers.resolve(
      this.shape,
      this.options.assignment.attribute,
    );
    if (handlers.length === 0) {
      this.snapshot = this.shape.captureState();
      this.canvas.setShapeAttributes(this.shape, this.patch);
      return;
    }

    const transaction = new AttributeTransaction(this.canvas, this.shape);
    try {
      for (const handler of handlers) {
        handler.apply(this.shape, this.options.assignment, transaction);
      }
      transaction.commit();
    } catch (error) {
      transaction.rollback();
      throw error;
    }
    this.transaction = transaction;
  }

  undo(): void {
    if (this.transaction !== null) {
      this.transaction.undo();
      return;
    }
    if (this.snapshot === null) {
      throw new CommandError("set 命令尚未执行，无法撤销");
    }
    this.canvas.setShapeAttributes(this.shape, this.snapshot);
  }
}
