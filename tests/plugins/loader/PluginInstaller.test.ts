import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { createPluginContext } from "../../../src/extension/PluginContext";
import { installPlugin } from "../../../src/plugins/loader/PluginInstaller";
import { RectShapeProvider } from "../../../src/plugins/builtin/shapes/RectShapeProvider";
import { StatsCommandHandler } from "../../../src/plugins/stats/StatsCommandHandler";
import { StatsPlugin } from "../../../src/plugins/stats/index";

const withFixture = (run: (directory: string, entryPath: string) => void): void => {
  const directory = mkdtempSync(path.join(tmpdir(), "svg-cli-install-"));
  mkdirSync(directory, { recursive: true });
  try {
    run(directory, path.join(directory, "plugin.js"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

const writeManifest = (directory: string, contributes: Record<string, readonly string[]>): void => {
  writeFileSync(
    path.join(directory, "package.json"),
    JSON.stringify({ name: "fixture-plugin", main: "plugin.js", contributes }),
  );
};

describe("插件安装与回滚", () => {
  it("激活成功后返回注册名称并保留注册", () => {
    withFixture((directory, entryPath) => {
      writeManifest(directory, { commands: ["stats"] });
      const context = createPluginContext();
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.commands.register(new StatsCommandHandler());
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.name).toBe("fixture");
        expect(result.registered.commands).toEqual(["stats"]);
      }
      expect(context.commands.find("stats")).not.toBeNull();
    });
  });

  it("manifest 与注册集合不一致时回滚", () => {
    withFixture((directory, entryPath) => {
      writeManifest(directory, { commands: ["declared"] });
      const context = createPluginContext();
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.commands.register(new StatsCommandHandler());
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("plugin manifest mismatch: fixture");
      }
      expect(context.commands.find("stats")).toBeNull();
      expect(context.commands.getHandlers()).toEqual([]);
    });
  });

  it("activate 抛错时回滚它此前登记的注册", () => {
    withFixture((directory, entryPath) => {
      writeManifest(directory, { commands: ["stats"] });
      const context = createPluginContext();
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.commands.register(new StatsCommandHandler());
          throw new Error("boom");
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("plugin failed to activate: fixture (boom)");
      }
      expect(context.commands.find("stats")).toBeNull();
    });
  });

  it("activate 抛错时回滚四类注册", () => {
    withFixture((directory, entryPath) => {
      writeManifest(directory, {
        shapes: ["rect"],
        commands: ["stats"],
        decorators: ["fixture-decorator"],
        attributes: ["fixture-attribute"],
      });
      const context = createPluginContext();
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.shapes.register(new RectShapeProvider());
          target.commands.register(new StatsCommandHandler());
          target.decorators.register({
            getName: () => "fixture-decorator",
            decorate: () => null,
          });
          target.attributes.register({
            getName: () => "fixture-attribute",
            handles: () => false,
            getPriority: () => 0,
            getComposition: () => "chain",
            apply: () => undefined,
          });
          throw new Error("boom");
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(false);
      expect(context.shapes.getProviders()).toEqual([]);
      expect(context.commands.getHandlers()).toEqual([]);
      expect(context.decorators.getDecorators()).toEqual([]);
      expect(context.attributes.getHandlers()).toEqual([]);
    });
  });

  it("重复注册时返回精确错误并保留先前插件", () => {
    withFixture((directory, entryPath) => {
      writeManifest(directory, { commands: ["stats"] });
      const context = createPluginContext();
      context.commands.register(new StatsCommandHandler());
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.commands.register(new StatsCommandHandler());
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("duplicate registration: command/stats");
      }
      expect(context.commands.getHandlers()).toHaveLength(1);
    });
  });

  it("缺少 manifest 时不激活插件", () => {
    withFixture((_directory, entryPath) => {
      const context = createPluginContext();
      const fixture = {
        getName: (): string => "fixture",
        activate: (target: typeof context): void => {
          target.commands.register(new StatsCommandHandler());
        },
      };

      const result = installPlugin(fixture, entryPath, "./fixture", context);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("plugin manifest not found: ./fixture");
      }
      expect(context.commands.getHandlers()).toEqual([]);
    });
  });

  it("安装真实 stats 插件包成功", () => {
    const context = createPluginContext();
    const installed = new StatsPlugin();
    const entry = path.resolve(__dirname, "../../../src/plugins/stats/index.ts");

    const result = installPlugin(installed, entry, "./stats", context);

    expect(result.ok).toBe(true);
    expect(context.commands.find("stats")).not.toBeNull();
  });
});
