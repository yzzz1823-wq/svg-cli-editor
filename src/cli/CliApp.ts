import { CliError } from "../errors/CliError";
import type { CommandManager } from "../command/CommandManager";
import type { CommandResolver } from "../extension/CommandResolver";
import type { Canvas } from "../core/Canvas";
import type { CliParser } from "./CliParser";
import type { ConsoleEchoObserver } from "./ConsoleEchoObserver";
import type { LineReader } from "./LineReader";
import type { OutputWriter } from "../io/OutputWriter";
import type { ParsedInvocation } from "./ParsedInvocation";

/** 输入结束时的兜底 reader：事件驱动的 REPL 不使用 run() 循环。 */
const NULL_READER: LineReader = { readLine: () => null };

export interface CliAppDependencies {
  readonly canvas: Canvas;
  readonly manager: CommandManager;
  readonly parser: CliParser;
  readonly commandFactory: CommandResolver;
  readonly output: OutputWriter;
  readonly lineReader?: LineReader;
  /** 保留给装配层；撤销/重做静默由 CommandContext 中的 echo 负责。 */
  readonly echo?: ConsoleEchoObserver;
}

/**
 * REPL 门面：读一行 → 解析 → 查命令注册表 → 执行 → 回显。
 *
 * 这里只做流程编排；业务规则在命令与 Canvas 中，错误统一由 EditorError 子类表达。
 * 具体动词不再由 switch 枚举，新增命令只需向注册表注册 handler。
 */
export class CliApp {
  private readonly deps: CliAppDependencies;

  constructor(deps: CliAppDependencies) {
    this.deps = deps;
  }

  /** 逐行处理，直到输入结束或用户输入 exit/quit。 */
  run(): void {
    const reader = this.deps.lineReader ?? NULL_READER;
    for (;;) {
      const line = reader.readLine();
      if (line === null) {
        return;
      }
      if (!this.executeLine(line)) {
        return;
      }
    }
  }

  /** 执行一行输入；返回 false 表示应结束会话（exit/quit）。 */
  executeLine(line: string): boolean {
    let invocation: ParsedInvocation | null;
    try {
      invocation = this.deps.parser.parse(line);
    } catch (error) {
      this.report(error);
      return true;
    }
    if (invocation === null) {
      return true;
    }

    const handler = this.deps.commandFactory.findHandler(invocation.verb);
    if (handler === null) {
      if (!this.deps.canvas.hasDocument()) {
        this.report(new CliError("no document. use 'init' or 'read' first"));
        return true;
      }
      this.report(
        new CliError(
          `未知命令：${invocation.verb}。输入 help 查看可用命令。`,
        ),
      );
      return true;
    }

    if (handler.requiresDocument() && !this.deps.canvas.hasDocument()) {
      this.report(new CliError("no document. use 'init' or 'read' first"));
      return true;
    }

    try {
      const request = this.deps.commandFactory.createRequest(invocation);
      if (request.endsSession) {
        request.command.execute();
        return false;
      }
      if (request.execution === "direct") {
        request.command.execute();
      } else {
        this.deps.manager.execute(request.command);
      }
    } catch (error) {
      this.report(error);
    }
    return true;
  }

  private report(error: unknown): void {
    if (error instanceof Error) {
      this.deps.output.writeLine(`error: ${error.message}`);
      return;
    }
    this.deps.output.writeLine(`error: ${String(error)}`);
  }
}
