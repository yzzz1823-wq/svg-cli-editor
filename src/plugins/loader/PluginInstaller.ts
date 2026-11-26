import type {
  CommandHandler,
} from "../../extension/CommandHandler";
import type { Plugin, PluginOptions } from "../../extension/Plugin";
import type { PluginContext } from "../../extension/PluginContext";
import { PluginError } from "../../errors/PluginError";
import {
  formatContributionSets,
  loadPluginManifest,
  PluginManifestError,
  sameNames,
  type PluginCategory,
  type PluginManifest,
} from "./PluginManifest";

type ShapeProvider = ReturnType<PluginContext["shapes"]["getProviders"]>[number];
type Decorator = ReturnType<PluginContext["decorators"]["getDecorators"]>[number];
type AttributeHandler = ReturnType<PluginContext["attributes"]["getHandlers"]>[number];

interface RegistrySnapshot {
  readonly shapes: readonly ShapeProvider[];
  readonly commands: readonly CommandHandler[];
  readonly decorators: readonly Decorator[];
  readonly attributes: readonly AttributeHandler[];
}

export interface RegisteredNames {
  readonly shapes: readonly string[];
  readonly commands: readonly string[];
  readonly decorators: readonly string[];
  readonly attributes: readonly string[];
}

export type PluginInstallResult =
  | {
      readonly ok: true;
      readonly name: string;
      readonly manifest: PluginManifest;
      readonly registered: RegisteredNames;
    }
  | { readonly ok: false; readonly error: string };

function capture(context: PluginContext): RegistrySnapshot {
  return {
    shapes: [...context.shapes.getProviders()],
    commands: [...context.commands.getHandlers()],
    decorators: [...context.decorators.getDecorators()],
    attributes: [...context.attributes.getHandlers()],
  };
}

function added<T>(before: readonly T[], after: readonly T[]): T[] {
  const existing = new Set(before);
  return after.filter((item) => !existing.has(item));
}

function rollback<T>(
  before: readonly T[],
  after: readonly T[],
  remove: (item: T) => void,
): void {
  for (const item of added(before, after).reverse()) {
    remove(item);
  }
}

function rollbackAll(context: PluginContext, before: RegistrySnapshot): void {
  rollback(before.shapes, context.shapes.getProviders(), (item) => context.shapes.unregister(item));
  rollback(before.commands, context.commands.getHandlers(), (item) => context.commands.unregister(item));
  rollback(before.decorators, context.decorators.getDecorators(), (item) => context.decorators.unregister(item));
  rollback(before.attributes, context.attributes.getHandlers(), (item) => context.attributes.unregister(item));
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function manifestMismatch(
  name: string,
  manifest: PluginManifest,
  registered: RegisteredNames,
): string | null {
  const categories: readonly PluginCategory[] = [
    "shapes",
    "commands",
    "decorators",
    "attributes",
  ];
  const mismatch = categories.some(
    (category) => !sameNames(manifest.contributes[category], registered[category]),
  );
  if (!mismatch) {
    return null;
  }
  const declared = formatContributionSets(manifest.contributes);
  const actual = formatContributionSets(registered);
  return `plugin manifest mismatch: ${name} (declared: ${declared}; registered: ${actual})`;
}

function registeredFrom(
  context: PluginContext,
  before: RegistrySnapshot,
): RegisteredNames {
  return {
    shapes: added(before.shapes, context.shapes.getProviders()).map((item) => item.getShapeName()),
    commands: added(before.commands, context.commands.getHandlers()).map((item) => item.getName()),
    decorators: added(before.decorators, context.decorators.getDecorators()).map((item) => item.getName()),
    attributes: added(before.attributes, context.attributes.getHandlers()).map((item) => item.getName()),
  };
}

/**
 * 安装一个已加载插件：激活 → 校验 manifest → 失败时回滚本次新增的全部注册。
 * 代码装配和配置装配都必须经过这里。
 */
export function installPlugin(
  plugin: Plugin,
  entryPath: string,
  moduleName: string,
  context: PluginContext,
  options?: PluginOptions,
): PluginInstallResult {
  const before = capture(context);
  let manifest: PluginManifest;
  try {
    manifest = loadPluginManifest(entryPath, moduleName);
  } catch (error) {
    if (error instanceof PluginManifestError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: `plugin manifest not found: ${moduleName}` };
  }

  let name: string;
  try {
    name = plugin.getName();
  } catch (error) {
    return { ok: false, error: `plugin failed to activate: ${moduleName} (${reasonOf(error)})` };
  }

  try {
    plugin.activate(context, options);
  } catch (error) {
    rollbackAll(context, before);
    const reason = reasonOf(error);
    if (error instanceof PluginError && error.message.startsWith("duplicate registration:")) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: `plugin failed to activate: ${name} (${reason})` };
  }

  const registered = registeredFrom(context, before);
  const mismatch = manifestMismatch(name, manifest, registered);
  if (mismatch !== null) {
    rollbackAll(context, before);
    return { ok: false, error: mismatch };
  }

  return { ok: true, name, manifest, registered };
}
