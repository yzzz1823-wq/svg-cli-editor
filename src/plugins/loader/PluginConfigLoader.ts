import { readFileSync } from "node:fs";
import * as path from "node:path";
import type { PluginOptions } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import type { OutputWriter } from "../../io/OutputWriter";
import {
  describePluginLoadFailure,
  loadPluginModule,
} from "./PluginModuleLoader";
import { installPlugin } from "./PluginInstaller";

export interface PluginConfigEntry {
  readonly module: string;
  readonly enabled: boolean;
  readonly options?: PluginOptions;
}

export interface LoadedPluginConfig {
  readonly path: string;
  readonly baseDir: string;
  readonly entries: readonly PluginConfigEntry[];
}

export type PluginConfigLoadResult =
  | { readonly ok: true; readonly config: LoadedPluginConfig }
  | { readonly ok: false; readonly error: "invalid plugin config" };

export class PluginConfigError extends Error {
  constructor(readonly detail: string) {
    super(detail);
    this.name = "PluginConfigError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseEntry(value: unknown, index: number): PluginConfigEntry {
  if (!isRecord(value)) {
    throw new PluginConfigError(`plugins[${index}] must be an object`);
  }
  const moduleName = value["module"];
  if (typeof moduleName !== "string" || moduleName.trim().length === 0) {
    throw new PluginConfigError(`plugins[${index}].module must be a non-empty string`);
  }
  const enabledValue = value["enabled"];
  if (enabledValue !== undefined && typeof enabledValue !== "boolean") {
    throw new PluginConfigError(`plugins[${index}].enabled must be a boolean`);
  }
  const optionsValue = value["options"];
  if (optionsValue !== undefined && !isRecord(optionsValue)) {
    throw new PluginConfigError(`plugins[${index}].options must be an object`);
  }

  const entry: {
    module: string;
    enabled: boolean;
    options?: PluginOptions;
  } = {
    module: moduleName.trim(),
    enabled: enabledValue !== false,
  };
  if (optionsValue !== undefined) {
    entry.options = optionsValue;
  }
  return entry;
}

/** 解析配置对象；结构错误抛出 PluginConfigError。 */
export function parsePluginConfig(value: unknown): readonly PluginConfigEntry[] {
  if (!isRecord(value)) {
    throw new PluginConfigError("root must be an object");
  }
  const plugins = value["plugins"];
  if (!Array.isArray(plugins)) {
    throw new PluginConfigError("plugins must be an array");
  }
  return plugins.map((entry, index) => parseEntry(entry, index));
}

export function readPluginConfig(configPath: string): PluginConfigLoadResult {
  const absolutePath = path.resolve(configPath);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(absolutePath, "utf8"));
  } catch {
    return { ok: false, error: "invalid plugin config" };
  }
  try {
    return {
      ok: true,
      config: {
        path: absolutePath,
        baseDir: path.dirname(absolutePath),
        entries: parsePluginConfig(raw),
      },
    };
  } catch {
    return { ok: false, error: "invalid plugin config" };
  }
}

function write(output: OutputWriter, text: string): void {
  output.writeLine(text);
}

/**
 * 依次激活配置中的插件。单个插件失败只输出错误并继续；返回 false 表示
 * 配置文件本身无效，调用方应回退到默认插件集合。
 */
export function activateConfiguredPlugins(
  configPath: string,
  context: PluginContext,
  output: OutputWriter,
): boolean {
  const loaded = readPluginConfig(configPath);
  if (!loaded.ok) {
    write(output, "error: invalid plugin config");
    return false;
  }

  for (const entry of loaded.config.entries) {
    if (!entry.enabled) {
      continue;
    }
    let module: ReturnType<typeof loadPluginModule>;
    try {
      module = loadPluginModule(entry.module, loaded.config.baseDir);
    } catch (error) {
      write(output, `error: ${describePluginLoadFailure(error)}`);
      continue;
    }
    const result = installPlugin(
      module.plugin,
      module.entryPath,
      entry.module,
      context,
      entry.options,
    );
    if (!result.ok) {
      write(output, `error: ${result.error}`);
    }
  }
  return true;
}
