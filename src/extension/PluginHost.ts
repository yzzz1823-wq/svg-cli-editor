import type { Canvas } from "../core/Canvas";

/** 保存成功后由宿主广播；插件只依赖这个最小订阅接口。 */
export interface SaveEventSource {
  subscribe(listener: () => void): () => void;
}

/** 组合根提供给“需要宿主状态”的插件的最小服务集。 */
export interface PluginHost {
  readonly canvas: Canvas;
  readonly saveEvents: SaveEventSource;
}

/**
 * 进程内保存事件总线。
 *
 * 监听器保存在实例字段中，随装配创建的宿主一起存在；组合根在文件写入成功后
 * 调用 `publish()`，插件不需要知道保存命令或文件路径。
 */
export class SaveEventBus implements SaveEventSource {
  private readonly listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return (): void => {
      this.listeners.delete(listener);
    };
  }

  publish(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
