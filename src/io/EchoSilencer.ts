/**
 * 回显抑制端口。
 *
 * undo/redo 命令会触发被撤销命令的 Canvas 事件；CLI 需要临时静默这些
 * 中间回显，只输出最终的“已撤销/已重做”一行。命令层只依赖本端口，
 * 不依赖具体的 ConsoleEchoObserver。
 */
export interface EchoSilencer {
  silenced<T>(task: () => T): T;
}
