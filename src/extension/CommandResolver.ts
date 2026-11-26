import type { CommandInvocation } from "./CommandInvocation";
import type { CommandHandler } from "./CommandHandler";
import type { CommandRequest } from "./CommandRequest";

/** CliApp 依赖的最小命令解析面；CommandFactory 是它的兼容实现。 */
export interface CommandResolver {
  findHandler(verb: string): CommandHandler | null;
  createRequest(invocation: CommandInvocation): CommandRequest;
}
