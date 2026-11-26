/**
 * 命令扩展点收到的调用形状。
 *
 * 只包含动词与已分词参数，不暴露 CliParser、CliApp 等宿主实现；
 * `src/cli/ParsedInvocation.ts` 保留同名别名以兼容 Phase 1 测试与调用方。
 */
export interface CommandInvocation {
  readonly verb: string;
  readonly args: readonly string[];
}
