import type { Canvas } from "../core/Canvas";
import type { CommandManager } from "../command/CommandManager";
import type { OutputWriter } from "../io/OutputWriter";
import type { SvgReader } from "../parser/SvgReader";
import type { SvgExportVisitor } from "../visitor/SvgExportVisitor";
import type { TextFileWriter } from "../io/TextFileWriter";
import type { EchoSilencer } from "../io/EchoSilencer";
import type { AttributeHandlerRegistry } from "./AttributeHandlerRegistry";
import type { CommandRegistry } from "./CommandRegistry";
import type { ShapeRegistry } from "./ShapeRegistry";
import type { TreeDecoratorRegistry } from "./TreeDecoratorRegistry";

/** 命令 handler 在创建执行请求时可用的宿主服务。 */
export interface CommandContext {
  readonly canvas: Canvas;
  readonly manager: CommandManager;
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly decorators: TreeDecoratorRegistry;
  readonly attributes: AttributeHandlerRegistry;
  readonly exportVisitor: SvgExportVisitor;
  readonly fileWriter: TextFileWriter;
  readonly reader: SvgReader;
  readonly output: OutputWriter;
  readonly echo: EchoSilencer | null;
}
