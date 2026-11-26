import { CliError } from "../../../errors/CliError";
import { Container } from "../../../core/Container";
import type { Command } from "../../../command/Command";
import type { CommandContext } from "../../../extension/CommandContext";
import type { CommandHandler } from "../../../extension/CommandHandler";
import type { CommandRequest } from "../../../extension/CommandRequest";
import type { CommandInvocation } from "../../../extension/CommandInvocation";
import type { Shape } from "../../../core/Shape";

/**
 * 内建命令处理器的共用校验与命令请求构造。
 * 处理器只创建命令对象，不直接执行，从而保持 undo 语义集中。
 */
export abstract class BaseCommandHandler implements CommandHandler {
  abstract getName(): string;

  getAliases(): readonly string[] {
    return [];
  }

  getHelp(): readonly string[] {
    return [];
  }

  requiresDocument(): boolean {
    return true;
  }

  abstract create(
    invocation: CommandInvocation,
    context: CommandContext,
  ): CommandRequest;

  protected request(
    command: Command,
    execution: "managed" | "direct" = "managed",
    endsSession = false,
  ): CommandRequest {
    return { command, execution, endsSession };
  }

  protected requireShape(context: CommandContext, name: string | undefined): Shape {
    if (name === undefined || name === "") {
      throw new CliError("缺少图形名称");
    }
    const shape = context.canvas.findShape(name);
    if (shape === null) {
      throw new CliError(`no such shape: ${name}`);
    }
    return shape;
  }

  protected requireGroup(context: CommandContext, name: string | undefined): Container {
    const shape = this.requireShape(context, name);
    if (!(shape instanceof Container)) {
      throw new CliError(`cannot ungroup composite shape: ${shape.getName()}`);
    }
    return shape;
  }

  protected requireContainer(
    context: CommandContext,
    name: string | undefined,
  ): Container {
    if (name === undefined || name === "") {
      throw new CliError("缺少图形名称");
    }
    const shape = context.canvas.findShape(name);
    if (shape === null) {
      throw new CliError(`no such container: ${name}`);
    }
    if (!(shape instanceof Container)) {
      throw new CliError(`not a container: ${name}`);
    }
    return shape;
  }

  protected requireArity(
    invocation: CommandInvocation,
    count: number,
    usage: string,
  ): void {
    if (invocation.args.length !== count) {
      throw new CliError(`用法：${usage}`);
    }
  }

  protected requireAtLeast(
    invocation: CommandInvocation,
    count: number,
    usage: string,
  ): void {
    if (invocation.args.length < count) {
      throw new CliError(`用法：${usage}`);
    }
  }

  protected integer(raw: string | undefined, label: string): number {
    const value = this.number(raw ?? "", label);
    if (!Number.isInteger(value)) {
      throw new CliError(`${label}必须是整数，收到："${raw ?? ""}"`);
    }
    return value;
  }

  protected number(raw: string, label: string): number {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new CliError(`${label}必须是数字，收到："${raw}"`);
    }
    return value;
  }
}
