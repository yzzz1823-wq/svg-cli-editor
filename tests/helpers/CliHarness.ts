import { Canvas } from "../../src/core/Canvas";
import { CommandManager } from "../../src/command/CommandManager";
import { DefaultContainerFactory } from "../../src/core/DefaultContainerFactory";
import { CliApp } from "../../src/cli/CliApp";
import { CliParser } from "../../src/cli/CliParser";
import { CommandFactory } from "../../src/cli/CommandFactory";
import { ConsoleEchoObserver } from "../../src/cli/ConsoleEchoObserver";
import { DefaultSvgElementFactory } from "../../src/parser/DefaultSvgElementFactory";
import { createPluginContext } from "../../src/extension/PluginContext";
import { SaveEventBus } from "../../src/extension/PluginHost";
import { SvgParser } from "../../src/parser/SvgParser";
import { SvgReader } from "../../src/parser/SvgReader";
import { SvgExportVisitor } from "../../src/visitor/SvgExportVisitor";
import {
  activateBuiltinPlugin,
  activateDefaultOptionalPlugins,
  activatePluginsFromConfig,
} from "../../src/plugins/loader/DefaultPlugins";
import { FakeOutputWriter } from "./FakeOutputWriter";
import { FakeTextFileStore } from "./FakeTextFileStore";
import { FakeTextFileWriter } from "./FakeTextFileWriter";
import type { ParsedInvocation } from "../../src/cli/ParsedInvocation";
import type { PluginContext } from "../../src/extension/PluginContext";
import type { TextFileWriter } from "../../src/io/TextFileWriter";

/** CLI 层测试的公共装配：真实 CliApp + 内存 I/O，同时提供“直接走工厂”的入口。 */
export interface CliHarness {
  readonly app: CliApp;
  readonly canvas: Canvas;
  readonly manager: CommandManager;
  readonly factory: CommandFactory;
  readonly output: FakeOutputWriter;
  readonly writer: FakeTextFileWriter;
  readonly store: FakeTextFileStore;
  readonly context: PluginContext;
  readonly saveEvents: SaveEventBus;
  executeLine(line: string): boolean;
  parse(line: string): ParsedInvocation;
  run(line: string): void;
}

export interface CliHarnessOptions {
  /** 默认 true：模拟已 init 的文档，避免每个用例都先输入 init。 */
  readonly initializeDocument?: boolean;
  /** 默认 false：测试默认只装内置插件，保持 Phase 1 golden 不变。 */
  readonly optionalPlugins?: boolean;
  /** 自定义插件上下文；提供后不再自动装配内置插件。 */
  readonly pluginContext?: PluginContext;
  /** 走配置装配；提供后优先于 optionalPlugins。 */
  readonly configPath?: string;
  /** 预置到内存文件系统的内容，供 read 用例使用。 */
  readonly files?: Record<string, string>;
}

export const createCliHarness = (options: CliHarnessOptions = {}): CliHarness => {
  const canvas = new Canvas(new DefaultContainerFactory());
  if (options.initializeDocument !== false) {
    // 在挂观察者之前初始化，避免把“文档已更新”回显混进用例输出。
    canvas.init(800, 600);
  }
  const manager = new CommandManager();
  const output = new FakeOutputWriter();
  const writer = new FakeTextFileWriter();
  const saveEvents = new SaveEventBus();
  const store = new FakeTextFileStore(options.files);
  const context = options.pluginContext ?? createPluginContext({ canvas, saveEvents });
  if (options.pluginContext === undefined) {
    activateBuiltinPlugin(context, output);
    if (options.configPath !== undefined) {
      activatePluginsFromConfig(options.configPath, context, output);
    } else if (options.optionalPlugins === true) {
      activateDefaultOptionalPlugins(context, output);
    }
  }
  const shapeFactory = new DefaultSvgElementFactory(context.shapes);

  // 模拟真实组合根：文件写成功后广播保存事件，供 modified-star 等插件重置基线。
  const fileWriter: TextFileWriter = {
    writeText: (path: string, content: string): void => {
      writer.writeText(path, content);
      saveEvents.publish();
    },
  };

  const echo = new ConsoleEchoObserver(output);
  canvas.attach(echo);

  const factory = new CommandFactory({
    canvas,
    shapeFactory,
    exportVisitor: new SvgExportVisitor(),
    fileWriter,
    reader: new SvgReader(new SvgParser(shapeFactory), store),
    output,
    manager,
    echo,
  }, {
    commands: context.commands,
    shapes: context.shapes,
    decorators: context.decorators,
    attributes: context.attributes,
  });

  const app = new CliApp({
    canvas,
    manager,
    parser: new CliParser(),
    commandFactory: factory,
    output,
    echo,
  });

  const parse = (line: string): ParsedInvocation => {
    const invocation = new CliParser().parse(line);
    if (invocation === null) {
      throw new Error(`测试输入不合法：${line}`);
    }
    return invocation;
  };

  return {
    app,
    canvas,
    manager,
    factory,
    output,
    writer,
    store,
    context,
    saveEvents,
    executeLine: (line: string) => app.executeLine(line),
    parse,
    run: (line: string) => manager.execute(factory.create(parse(line))),
  };
};
