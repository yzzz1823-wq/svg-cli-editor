import { StatsCommandHandler } from "./StatsCommandHandler";
import type { Plugin } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import type { PluginOptions } from "../../extension/Plugin";

export class StatsPlugin implements Plugin {
  getName(): string {
    return "stats";
  }

  activate(context: PluginContext, _options?: PluginOptions): void {
    context.commands.register(new StatsCommandHandler());
  }
}

const statsPlugin = new StatsPlugin();

export default statsPlugin;
