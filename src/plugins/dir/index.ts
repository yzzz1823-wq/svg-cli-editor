import { DirCommandHandler } from "./DirCommandHandler";
import { NodeDirectoryReader } from "./NodeDirectoryReader";
import type { DirectoryReader } from "./DirectoryReader";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import type { PluginOptions } from "../../extension/Plugin";

export class DirPlugin implements Plugin {
  constructor(
    private readonly reader: DirectoryReader = new NodeDirectoryReader(),
    private readonly currentDirectory: () => string = () => process.cwd(),
  ) {}

  getName(): string {
    return "dir";
  }

  activate(context: PluginContext, _options?: PluginOptions): void {
    context.commands.register(
      new DirCommandHandler(this.reader, this.currentDirectory),
    );
  }
}

const dirPlugin = new DirPlugin();

export default dirPlugin;
