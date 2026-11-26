import { existsSync, readFileSync } from "node:fs";
import * as path from "node:path";
import { PluginError } from "../../errors/PluginError";

export type PluginCategory = "shapes" | "commands" | "decorators" | "attributes";

export const PLUGIN_CATEGORIES: readonly PluginCategory[] = [
  "shapes",
  "commands",
  "decorators",
  "attributes",
];

export interface PluginManifest {
  readonly name: string;
  readonly packagePath: string;
  readonly contributes: Readonly<Record<PluginCategory, readonly string[]>>;
}

export class PluginManifestError extends PluginError {}

function emptyContributes(): Record<PluginCategory, readonly string[]> {
  return {
    shapes: [],
    commands: [],
    decorators: [],
    attributes: [],
  };
}

function nextPackageJson(entryPath: string): string | null {
  let directory = path.dirname(entryPath);
  for (;;) {
    const candidate = path.join(directory, "package.json");
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(directory);
    if (parent === directory) {
      return null;
    }
    directory = parent;
  }
}

function readContribution(
  value: unknown,
  category: PluginCategory,
  moduleName: string,
): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new PluginManifestError(
      `plugin manifest invalid: ${moduleName} (contributes.${category} must be a string array)`,
    );
  }
  return [...value];
}

/** 读取模块入口最近的 package.json，并把缺失的 contributes 视为空集合。 */
export function loadPluginManifest(
  entryPath: string,
  moduleName: string,
): PluginManifest {
  const packagePath = nextPackageJson(entryPath);
  if (packagePath === null) {
    throw new PluginManifestError(`plugin manifest not found: ${moduleName}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(packagePath, "utf8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new PluginManifestError(
      `plugin manifest invalid: ${moduleName} (${reason})`,
    );
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new PluginManifestError(`plugin manifest invalid: ${moduleName} (root must be an object)`);
  }

  const record = parsed as Record<string, unknown>;
  const contributes = record.contributes;
  if (
    contributes !== undefined &&
    (contributes === null || typeof contributes !== "object" || Array.isArray(contributes))
  ) {
    throw new PluginManifestError(
      `plugin manifest invalid: ${moduleName} (contributes must be an object)`,
    );
  }
  const contributionRecord = (contributes ?? {}) as Record<string, unknown>;
  const declared = emptyContributes();
  for (const category of PLUGIN_CATEGORIES) {
    (declared as Record<PluginCategory, readonly string[]>)[category] = readContribution(
      contributionRecord[category],
      category,
      moduleName,
    );
  }

  return {
    name: typeof record.name === "string" && record.name.length > 0
      ? record.name
      : path.basename(path.dirname(packagePath)),
    packagePath,
    contributes: declared,
  };
}

export function categorySet(values: readonly string[]): readonly string[] {
  return [...new Set(values)].sort();
}

export function sameNames(left: readonly string[], right: readonly string[]): boolean {
  const a = categorySet(left);
  const b = categorySet(right);
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function formatContributionSets(
  values: Readonly<Record<PluginCategory, readonly string[]>>,
): string {
  return PLUGIN_CATEGORIES.map(
    (category) => `${category}=[${categorySet(values[category]).join(", ")}]`,
  ).join("; ");
}
