import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Canvas } from "./core/Canvas";
import { DefaultContainerFactory } from "./core/DefaultContainerFactory";
import { CommandManager } from "./command/CommandManager";
import { CliApp } from "./cli/CliApp";
import { CliParser } from "./cli/CliParser";
import { CommandFactory } from "./cli/CommandFactory";
import { ConsoleEchoObserver } from "./cli/ConsoleEchoObserver";
import { DefaultSvgElementFactory } from "./parser/DefaultSvgElementFactory";
import { createPluginContext } from "./extension/PluginContext";
import { SaveEventBus } from "./extension/PluginHost";
import { SvgExportVisitor } from "./visitor/SvgExportVisitor";
import { SvgParser } from "./parser/SvgParser";
import { SvgReader } from "./parser/SvgReader";
import {
  activateBuiltinPlugin,
  activateDefaultOptionalPlugins,
  activatePluginsFromConfig,
} from "./plugins/loader/DefaultPlugins";
import type { OutputWriter } from "./io/OutputWriter";
import type { TextFileStore } from "./io/TextFileStore";
import type { TextFileWriter } from "./io/TextFileWriter";

interface ConfigArgument {
  readonly configPath?: string;
  readonly invalid: boolean;
}

/** 仅支持 `--config <path>` 与 `--config=<path>`；不给参数时使用代码装配。 */
function parseConfigArgument(argv: readonly string[]): ConfigArgument {
  let configPath: string | undefined;
  let invalid = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === undefined) {
      continue;
    }
    if (argument === "--config") {
      const value = argv[index + 1];
      if (value === undefined || value.length === 0) {
        invalid = true;
        configPath = undefined;
      } else {
        configPath = value;
        index += 1;
      }
    } else if (argument.startsWith("--config=")) {
      const value = argument.slice("--config=".length);
      if (value.length === 0) {
        invalid = true;
        configPath = undefined;
      } else {
        configPath = value;
      }
    }
  }
  return invalid ? { invalid } : configPath === undefined ? { invalid: false } : { configPath, invalid: false };
}

/** 进程入口：装配所有协作者（唯一允许直接 new 具体实现的地方）并启动 REPL。 */
function main(): void {
  const output: OutputWriter = {
    writeLine: (text: string): void => {
      process.stdout.write(`${text}\n`);
    },
  };

  const configArgument = parseConfigArgument(process.argv.slice(2));
  // 先建画布与保存总线：需要宿主状态的可选插件（如 modified-star）在激活时即绑定。
  const canvas = new Canvas(new DefaultContainerFactory());
  const saveEvents = new SaveEventBus();
  const context = createPluginContext({ canvas, saveEvents });
  activateBuiltinPlugin(context, output);
  if (configArgument.invalid) {
    output.writeLine("error: invalid plugin config");
    activateDefaultOptionalPlugins(context, output);
  } else if (configArgument.configPath !== undefined) {
    activatePluginsFromConfig(configArgument.configPath, context, output);
  } else {
    activateDefaultOptionalPlugins(context, output);
  }

  const echo = new ConsoleEchoObserver(output);
  canvas.attach(echo);

  const shapeFactory = new DefaultSvgElementFactory(context.shapes);
  const fileStore: TextFileStore = {
    readText: (path: string): string => readFileSync(path, "utf8"),
  };
  const fileWriter: TextFileWriter = {
    writeText: (path: string, content: string): void => {
      writeFileSync(path, content, "utf8");
      saveEvents.publish();
    },
  };
  const reader = new SvgReader(new SvgParser(shapeFactory), fileStore);

  const manager = new CommandManager();
  const commandFactory = new CommandFactory({
    canvas,
    shapeFactory,
    exportVisitor: new SvgExportVisitor(),
    fileWriter,
    reader,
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
    commandFactory,
    output,
    echo,
  });

  const readline = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "svg> ",
  });

  output.writeLine("SVG CLI 编辑器（输入 help 查看命令，exit 退出）");
  readline.prompt();
  readline.on("line", (line: string) => {
    if (app.executeLine(line)) {
      readline.prompt();
    } else {
      readline.close();
    }
  });
  readline.on("close", () => {
    process.stdout.write("\n");
  });
}

main();
