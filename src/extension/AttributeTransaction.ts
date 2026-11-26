import { CommandError } from "../errors/CommandError";
import type { Canvas } from "../core/Canvas";
import type { Shape } from "../core/Shape";
import type { AttributePatch } from "../core/AttributePatch";

/**
 * 一次命令内的属性修改事务。
 *
 * handler 通过 set 修改任意目标/子部件，事务只记录首次快照；
 * commit 发送唯一一次 set 事件，失败 rollback 静默恢复，undo 恢复并再发一次事件。
 */
export class AttributeTransaction {
  private readonly snapshots = new Map<Shape, AttributePatch>();
  private committed = false;

  constructor(
    private readonly canvas: Canvas,
    private readonly target: Shape,
  ) {}

  set(shape: Shape, patch: AttributePatch): void {
    if (!this.snapshots.has(shape)) {
      this.snapshots.set(shape, shape.captureState());
    }
    shape.applyPatch(patch);
  }

  commit(): void {
    if (this.committed) {
      return;
    }
    this.canvas.setShapeAttributes(this.target, {});
    this.committed = true;
  }

  rollback(): void {
    for (const [shape, snapshot] of [...this.snapshots].reverse()) {
      shape.applyPatch(snapshot);
    }
    this.snapshots.clear();
    this.committed = false;
  }

  undo(): void {
    if (!this.committed) {
      throw new CommandError("set 命令尚未执行，无法撤销");
    }
    for (const [shape, snapshot] of [...this.snapshots].reverse()) {
      shape.applyPatch(snapshot);
    }
    this.canvas.setShapeAttributes(this.target, {});
  }

  isCommitted(): boolean {
    return this.committed;
  }
}
