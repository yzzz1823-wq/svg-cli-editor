import { existsSync, readFileSync, statSync } from "node:fs";
import * as path from "node:path";
import type { Plugin } from "../../extension/Plugin";

export interface LoadedPluginModule {
  readonly plugin: Plugin;
  readonly entryPath: string;
}

export class PluginResolveError extends Error {
  constructor(readonly moduleName: string) {
    super(`plugin not found: ${moduleName}`);
    this.name = "PluginResolveError";
  }
}

export class PluginModuleLoadError extends Error {
  constructor(
    readonly moduleName: string,
    readonly reason: string,
  ) {
    super(`plugin failed to load: ${moduleName} (${reason})`);
    this.name = "PluginModuleLoadError";
  }
}

export class PluginDefaultExportError extends Error {
  constructor(readonly moduleName: string) {
    super(`plugin has no default export: ${moduleName}`);
    this.name = "PluginDefaultExportError";
  }
}

function isPlugin(value: unknown): value is Plugin {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) {
    return false;
  }
  const candidate = value as { getName?: unknown; activate?: unknown };
  return typeof candidate.getName === "function" && typeof candidate.activate === "function";
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function resolveRelativeDirectory(spec: string, baseDir: string): string | null {
  if (!spec.startsWith(".") && !path.isAbsolute(spec)) {
    return null;
  }
  const absolute = path.resolve(baseDir, spec);
  if (!existsSync(absolute)) {
    return null;
  }
  const stats = statSync(absolute);
  if (stats.isFile()) {
    return absolute;
  }
  if (!stats.isDirectory()) {
    return null;
  }

  const packagePath = path.join(absolute, "package.json");
  if (existsSync(packagePath)) {
    try {
      const parsed = JSON.parse(readFileSync(packagePath, "utf8")) as { main?: unknown };
      if (typeof parsed.main === "string") {
        const main = path.resolve(absolute, parsed.main);
        for (const candidate of [main, `${main}.ts`, `${main}.js`, path.join(main, "index.ts")]) {
          if (existsSync(candidate) && statSync(candidate).isFile()) {
            return candidate;
          }
        }
      }
    } catch {
      // 无效 package.json 交给 manifest 阶段报告。
    }
  }
  for (const candidate of ["index.ts", "index.js", "index.json"]) {
    const file = path.join(absolute, candidate);
    if (existsSync(file) && statSync(file).isFile()) {
      return file;
    }
  }
  return null;
}

/** 按模块字符串解析并加载插件；相对路径以 baseDir 为基准。 */
export function loadPluginModule(moduleName: string, baseDir: string): LoadedPluginModule {
  let entryPath: string;
  try {
    entryPath = require.resolve(moduleName, { paths: [baseDir] });
  } catch (error) {
    const relative = resolveRelativeDirectory(moduleName, baseDir);
    if (relative === null) {
      throw new PluginResolveError(moduleName);
    }
    entryPath = relative;
    void error;
  }

  let loaded: unknown;
  try {
    loaded = require(entryPath);
  } catch (error) {
    throw new PluginModuleLoadError(moduleName, reasonOf(error));
  }

  const exported = loaded as { default?: unknown } | null | undefined;
  let candidate: unknown = exported?.default;
  if (candidate === undefined && isPlugin(loaded)) {
    // CommonJS 插件可以用 module.exports 直接导出插件实例。
    candidate = loaded;
  }
  if (candidate === undefined) {
    throw new PluginDefaultExportError(moduleName);
  }
  if (!isPlugin(candidate) && typeof candidate === "function") {
    try {
      candidate = new (candidate as new () => unknown)();
    } catch (error) {
      throw new PluginModuleLoadError(moduleName, reasonOf(error));
    }
  }
  if (!isPlugin(candidate)) {
    throw new PluginDefaultExportError(moduleName);
  }

  return { plugin: candidate, entryPath };
}

export function describePluginLoadFailure(error: unknown): string {
  if (error instanceof PluginResolveError) {
    return error.message;
  }
  if (error instanceof PluginModuleLoadError) {
    return error.message;
  }
  if (error instanceof PluginDefaultExportError) {
    return error.message;
  }
  const reason = reasonOf(error);
  return reason.length > 0 ? reason : "unknown error";
}
