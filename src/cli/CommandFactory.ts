import { CliError } from "../errors/CliError";
import { CommandManager } from "../command/CommandManager";
import { DefaultSvgElementFactory } from "../parser/DefaultSvgElementFactory";
import { createBuiltinCommandRegistry } from "../plugins/builtin/BuiltinCommandPlugin";
import { createBuiltinShapeRegistry } from "../plugins/builtin/BuiltinShapePlugin";
import { AttributeHandlerRegistry } from "../extension/AttributeHandlerRegistry";
import { TreeDecoratorRegistry } from "../extension/TreeDecoratorRegistry";
import type { Canvas } from "../core/Canvas";
import type { Command } from "../command/Command";
import type { CommandContext } from "../extension/CommandContext";
import type { CommandHandler } from "../extension/CommandHandler";
import type { CommandRegistry } from "../extension/CommandRegistry";
import type { CommandRequest } from "../extension/CommandRequest";
import type { CommandResolver } from "../extension/CommandResolver";
import type { ConsoleEchoObserver } from "../cli/ConsoleEchoObserver";
import type { OutputWriter } from "../io/OutputWriter";
import type { ParsedInvocation } from "./ParsedInvocation";
import type { ShapeRegistry } from "../extension/ShapeRegistry";
import type { SvgElementFactory } from "../parser/SvgElementFactory";
import type { SvgExportVisitor } from "../visitor/SvgExportVisitor";
import type { SvgReader } from "../parser/SvgReader";
import type { TextFileWriter } from "../io/TextFileWriter";

export interface CommandFactoryDependencies {
  readonly canvas: Canvas;
  readonly shapeFactory: SvgElementFactory;
  readonly exportVisitor: SvgExportVisitor;
  readonly fileWriter: TextFileWriter;
  readonly reader: SvgReader;
  readonly output: OutputWriter;
  readonly manager?: CommandManager;
  readonly echo?: ConsoleEchoObserver;
}

export interface CommandFactoryOptions {
  readonly commands?: CommandRegistry;
  readonly shapes?: ShapeRegistry;
  readonly decorators?: TreeDecoratorRegistry;
  readonly attributes?: AttributeHandlerRegistry;
}

/**
 * 兼容适配器：保留 Phase 1 的构造方式与 create 返回类型，
 * 实际分派已经委托给 CommandRegistry 中的 CommandHandler。
 */
export class CommandFactory implements CommandResolver {
  private readonly registry: CommandRegistry;
  private readonly context: CommandContext;

  constructor(
    deps: CommandFactoryDependencies,
    options: CommandFactoryOptions = {},
  ) {
    const shapes =
      options.shapes ??
      (deps.shapeFactory instanceof DefaultSvgElementFactory
        ? deps.shapeFactory.getRegistry()
        : createBuiltinShapeRegistry());
    const commands = options.commands ?? createBuiltinCommandRegistry();
    const decorators = options.decorators ?? new TreeDecoratorRegistry();
    const attributes = options.attributes ?? new AttributeHandlerRegistry();

    this.registry = commands;
    this.context = {
      canvas: deps.canvas,
      manager: deps.manager ?? new CommandManager(),
      shapes,
      commands,
      decorators,
      attributes,
      exportVisitor: deps.exportVisitor,
      fileWriter: deps.fileWriter,
      reader: deps.reader,
      output: deps.output,
      echo: deps.echo ?? null,
    };
  }

  create(invocation: ParsedInvocation): Command {
    return this.createRequest(invocation).command;
  }

  findHandler(verb: string): CommandHandler | null {
    return this.registry.find(verb);
  }

  createRequest(invocation: ParsedInvocation): CommandRequest {
    const handler = this.findHandler(invocation.verb);
    if (handler === null) {
      throw new CliError(`未知命令：${invocation.verb}。输入 help 查看可用命令。`);
    }
    return handler.create(invocation, this.context);
  }
}
