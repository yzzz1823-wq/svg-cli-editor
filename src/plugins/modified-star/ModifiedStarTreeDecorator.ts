import type { Canvas } from "../../core/Canvas";
import type { CanvasEvent } from "../../core/CanvasEvent";
import type { CanvasObserver } from "../../core/CanvasObserver";
import { Container } from "../../core/Container";
import type { Shape } from "../../core/Shape";
import type { TreeDecorator } from "../../extension/TreeDecorator";

/** save 成功后由装配层通知；插件只依赖这个最小订阅接口。 */
export interface SaveEventSource {
  subscribe(listener: () => void): () => void;
}

/**
 * 在形状行尾追加 `*`：内容与最近一次保存（或刚 init/read 的文档）不同即为脏。
 *
 * 脏状态完全保存在本实例中：基线按形状名记录序列化签名，每次 tree 渲染时
 * 重新计算并比较，因此 undo/redo 不需要特殊处理，只要内容回到保存点，星号
 * 就会消失。容器的签名包含直接子节点名，且任一后代变脏时祖先也标脏；根行
 * 不经过 TreeDecorator，故星号只出现在形状行。
 */
export class ModifiedStarTreeDecorator implements TreeDecorator, CanvasObserver {
  private readonly canvas: Canvas | null;
  private readonly saveEvents: SaveEventSource | null;
  private readonly baseline = new Map<string, string>();
  private root: Container | null = null;
  private baselineWidth = 0;
  private baselineHeight = 0;
  private started = false;
  private readonly stopCallbacks: Array<() => void> = [];

  public constructor(
    canvas: Canvas | null = null,
    saveEvents: SaveEventSource | null = null,
  ) {
    this.canvas = canvas;
    this.saveEvents = saveEvents;
    this.captureBaseline();
  }

  public getName(): string {
    return "modified-star";
  }

  public decorate(shape: Shape): string | null {
    const canvas = this.canvas;
    if (canvas === null || shape.getParent() === null) {
      return null;
    }
    if (
      canvas.getWidth() !== this.baselineWidth ||
      canvas.getHeight() !== this.baselineHeight
    ) {
      return "*";
    }
    return this.isDirty(shape) ? "*" : null;
  }

  /** 注册成功后再挂观察者，避免重复注册失败时残留监听。 */
  public start(): void {
    const canvas = this.canvas;
    if (this.started || canvas === null) {
      return;
    }
    this.started = true;
    canvas.attach(this);
    this.stopCallbacks.push(() => {
      canvas.detach(this);
    });
    const unsubscribe = this.saveEvents?.subscribe(() => {
      this.captureBaseline();
    });
    if (unsubscribe !== undefined) {
      this.stopCallbacks.push(unsubscribe);
    }
  }

  /** 注销时解除画布观察与保存订阅，避免安装回滚后残留监听。 */
  public dispose(): void {
    this.started = false;
    for (const stop of this.stopCallbacks.splice(0)) {
      stop();
    }
  }

  public update(event: CanvasEvent): void {
    const canvas = this.canvas;
    if (canvas === null || event.operation !== "document") {
      return;
    }
    if (canvas.getRoot() !== this.root) {
      this.captureBaseline();
    }
  }

  private captureBaseline(): void {
    const canvas = this.canvas;
    if (canvas === null) {
      return;
    }
    this.root = canvas.getRoot();
    this.baseline.clear();
    for (const child of this.root.getChildren()) {
      this.collect(child);
    }
    this.baselineWidth = canvas.getWidth();
    this.baselineHeight = canvas.getHeight();
  }

  private collect(shape: Shape): void {
    this.baseline.set(shape.getName(), this.signature(shape));
    if (shape instanceof Container) {
      for (const child of shape.getChildren()) {
        this.collect(child);
      }
    }
  }

  private isDirty(shape: Shape): boolean {
    if (this.baseline.get(shape.getName()) !== this.signature(shape)) {
      return true;
    }
    if (shape instanceof Container) {
      for (const child of shape.getChildren()) {
        if (this.isDirty(child)) {
          return true;
        }
      }
    }
    return false;
  }

  private signature(shape: Shape): string {
    const parent = shape.getParent();
    const attributes = Object.entries(shape.getAttributes()).sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0,
    );
    return JSON.stringify({
      tag: shape.getTag(),
      state: shape.captureState(),
      attributes,
      parent: parent === null ? "" : parent.getName(),
      siblingIndex: parent === null ? -1 : parent.indexOf(shape),
      children:
        shape instanceof Container
          ? shape.getChildren().map((child) => child.getName())
          : null,
    });
  }
}
