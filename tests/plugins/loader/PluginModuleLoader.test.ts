import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import {
  loadPluginModule,
  PluginDefaultExportError,
  PluginModuleLoadError,
  PluginResolveError,
} from "../../../src/plugins/loader/PluginModuleLoader";

const withTempDir = (run: (directory: string) => void): void => {
  const directory = mkdtempSync(path.join(tmpdir(), "svg-cli-module-"));
  try {
    run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

const writePlugin = (directory: string, body: string, contributes = { commands: ["fixture"] }): void => {
  const pluginDirectory = path.join(directory, "fixture-plugin");
  mkdirSync(pluginDirectory);
  writeFileSync(path.join(pluginDirectory, "plugin.js"), body);
  writeFileSync(
    path.join(pluginDirectory, "package.json"),
    JSON.stringify({ name: "fixture-plugin", main: "plugin.js", contributes }),
  );
};

describe("插件模块加载", () => {
  it("加载 default 导出的插件实例", () => {
    withTempDir((directory) => {
      writePlugin(
        directory,
        "module.exports = { default: { getName() { return 'fixture'; }, activate() {} } };",
      );

      const loaded = loadPluginModule("./fixture-plugin", directory);

      expect(loaded.plugin.getName()).toBe("fixture");
      expect(loaded.entryPath).toBe(path.join(directory, "fixture-plugin", "plugin.js"));
    });
  });

  it("兼容 CommonJS 直接导出插件实例", () => {
    withTempDir((directory) => {
      writePlugin(
        directory,
        "module.exports = { getName() { return 'cjs'; }, activate() {} };",
      );

      expect(loadPluginModule("./fixture-plugin", directory).plugin.getName()).toBe("cjs");
    });
  });

  it("实例化 default 导出的插件类", () => {
    withTempDir((directory) => {
      writePlugin(
        directory,
        "module.exports = { default: class { getName() { return 'class'; } activate() {} } };",
      );

      expect(loadPluginModule("./fixture-plugin", directory).plugin.getName()).toBe("class");
    });
  });

  it("模块不存在时报告 plugin not found", () => {
    withTempDir((directory) => {
      expect(() => loadPluginModule("@fixture/definitely-missing", directory))
        .toThrow(PluginResolveError);
      expect(() => loadPluginModule("@fixture/definitely-missing", directory))
        .toThrow("plugin not found: @fixture/definitely-missing");
    });
  });

  it("没有 default 导出时报告明确错误", () => {
    withTempDir((directory) => {
      writePlugin(directory, "module.exports = { named: true };");

      expect(() => loadPluginModule("./fixture-plugin", directory))
        .toThrow(PluginDefaultExportError);
    });
  });

  it("依赖求值失败报告 plugin failed to load，而不是 not found", () => {
    withTempDir((directory) => {
      writePlugin(directory, "require('./missing-dependency'); module.exports = {};");

      expect(() => loadPluginModule("./fixture-plugin", directory))
        .toThrow(PluginModuleLoadError);
      expect(() => loadPluginModule("./fixture-plugin", directory))
        .toThrow(/plugin failed to load: \.\/fixture-plugin/);
    });
  });
});
