import * as path from "node:path";
import builtinPlugin from "../builtin";
import type { PluginContext } from "../../extension/PluginContext";
import type { OutputWriter } from "../../io/OutputWriter";
import { activateConfiguredPlugins } from "./PluginConfigLoader";
import {
  describePluginLoadFailure,
  loadPluginModule,
} from "./PluginModuleLoader";
import { installPlugin } from "./PluginInstaller";

/** 默认启用的可选插件；内置命令/图形始终由代码装配激活。 */
export const DEFAULT_OPTIONAL_PLUGINS: readonly string[] = [
  "./stats",
  "./dir",
  "./box",
  "./modified-star",
];

const PLUGINS_ROOT = path.resolve(__dirname, "..");
const BUILTIN_ENTRY = path.join(PLUGINS_ROOT, "builtin", "index.ts");
const BUILTIN_MODULE = "@svgframe/plugin-builtin";

function reportFailure(output: OutputWriter, message: string): void {
  output.writeLine(`error: ${message}`);
}

/** 装配内置能力；失败时打印错误但不阻止会话启动。 */
export function activateBuiltinPlugin(
  context: PluginContext,
  output: OutputWriter,
): void {
  const result = installPlugin(builtinPlugin, BUILTIN_ENTRY, BUILTIN_MODULE, context);
  if (!result.ok) {
    reportFailure(output, result.error);
  }
}

function activateOptionalModule(
  moduleName: string,
  baseDir: string,
  context: PluginContext,
  output: OutputWriter,
): void {
  let loaded: ReturnType<typeof loadPluginModule>;
  try {
    loaded = loadPluginModule(moduleName, baseDir);
  } catch (error) {
    reportFailure(output, describePluginLoadFailure(error));
    return;
  }
  const result = installPlugin(loaded.plugin, loaded.entryPath, moduleName, context);
  if (!result.ok) {
    reportFailure(output, result.error);
  }
}

/** 代码装配的默认可选插件集合。 */
export function activateDefaultOptionalPlugins(
  context: PluginContext,
  output: OutputWriter,
): void {
  for (const moduleName of DEFAULT_OPTIONAL_PLUGINS) {
    activateOptionalModule(moduleName, PLUGINS_ROOT, context, output);
  }
}

/** 配置文本无效时回退到默认可选插件，与代码装配保持同一能力集合。 */
export function activatePluginsFromConfig(
  configPath: string,
  context: PluginContext,
  output: OutputWriter,
): boolean {
  const valid = activateConfiguredPlugins(configPath, context, output);
  if (!valid) {
    activateDefaultOptionalPlugins(context, output);
  }
  return valid;
}
