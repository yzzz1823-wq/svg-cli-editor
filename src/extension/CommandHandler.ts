import type { CommandInvocation } from "./CommandInvocation";
import type { CommandContext } from "./CommandContext";
import type { CommandRequest } from "./CommandRequest";

/**
 * 命令分发扩展点：注册元数据、别名、help 行，并把一次调用翻译成 CommandRequest。
 *
 * 内核只依赖本接口；具体命令由 CommandRegistry 装配。
 */
export interface CommandHandler {
  getName(): string;
  getAliases(): readonly string[];
  getHelp(): readonly string[];
  requiresDocument(): boolean;
  create(invocation: CommandInvocation, context: CommandContext): CommandRequest;
}
