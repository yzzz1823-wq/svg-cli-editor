import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { createPluginContext } from "../../../src/extension/PluginContext";
import { activateConfiguredPlugins, parsePluginConfig } from "../../../src/plugins/loader/PluginConfigLoader";
import { FakeOutputWriter } from "../../helpers/FakeOutputWriter";

const withTempRoot = (run: (root: string) => void): void => {
  const root = mkdtempSync(path.join(tmpdir(), "svg-cli-config-"));
  try {
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const writeConfig = (root: string, value: unknown): string => {
  const configPath = path.join(root, "plugins.config.json");
  writeFileSync(configPath, JSON.stringify(value));
  return configPath;
};

describe("插件配置解析", () => {
  it("解析启用状态与 options", () => {
    const entries = parsePluginConfig({
      plugins: [
        { module: "./a", options: { x: 1 } },
        { module: "./b", enabled: false },
      ],
    });

    expect(entries).toHaveLength(2);
    expect(entries[0]?.module).toBe("./a");
    expect(entries[0]?.enabled).toBe(true);
    expect(entries[0]?.options).toEqual({ x: 1 });
    expect(entries[1]?.enabled).toBe(false);
  });

  it.each([
    ["根不是对象", []],
    ["plugins 不是数组", { plugins: {} }],
    ["插件项不是对象", { plugins: ["a"] }],
    ["module 为空", { plugins: [{ module: "" }] }],
    ["enabled 不是布尔", { plugins: [{ module: "./a", enabled: "yes" }] }],
    ["options 不是对象", { plugins: [{ module: "./a", options: [] }] }],
  ])("结构非法：%s", (_label, value) => {
    expect(() => parsePluginConfig(value)).toThrow();
  });
});

describe("配置化装配", () => {
  it("按配置启用/禁用插件，禁用项不注册", () => {
    const root = mkdtempSync(path.join(tmpdir(), "svg-cli-config-"));
    try {
      const stats = path.resolve(__dirname, "../../../src/plugins/stats");
      const dir = path.resolve(__dirname, "../../../src/plugins/dir");
      const configPath = writeConfig(root, {
        plugins: [
          { module: stats },
          { module: dir, enabled: false },
        ],
      });
      const context = createPluginContext();
      const output = new FakeOutputWriter();

      expect(activateConfiguredPlugins(configPath, context, output)).toBe(true);
      expect(context.commands.find("stats")).not.toBeNull();
      expect(context.commands.find("dir")).toBeNull();
      expect(output.linesWritten()).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("把 options 传给插件 activate", () => {
    withTempRoot((root) => {
      const pluginDirectory = path.join(root, "plugins", "fixture");
      mkdirSync(pluginDirectory, { recursive: true });
      writeFileSync(
        path.join(pluginDirectory, "package.json"),
        JSON.stringify({
          name: "fixture",
          main: "plugin.js",
          contributes: { commands: ["optcmd"] },
        }),
      );
      writeFileSync(
        path.join(pluginDirectory, "plugin.js"),
        `module.exports = {
          default: {
            getName() { return "fixture"; },
            activate(context, options) {
              context.commands.register({
                getName() { return options.commandName; },
                getAliases() { return []; },
                getHelp() { return []; },
                requiresDocument() { return false; },
                create() { throw new Error("not called"); },
              });
            },
          },
        };`,
      );
      const configPath = writeConfig(root, {
        plugins: [
          {
            module: "./plugins/fixture",
            options: { commandName: "optcmd" },
          },
        ],
      });
      const context = createPluginContext();

      expect(activateConfiguredPlugins(configPath, context, new FakeOutputWriter())).toBe(true);
      expect(context.commands.find("optcmd")).not.toBeNull();
    });
  });

  it("配置无效时输出固定错误并返回 false", () => {
    withTempRoot((root) => {
      const configPath = path.join(root, "plugins.config.json");
      writeFileSync(configPath, "{");
      const output = new FakeOutputWriter();

      expect(activateConfiguredPlugins(configPath, createPluginContext(), output)).toBe(false);
      expect(output.linesWritten()).toEqual(["error: invalid plugin config"]);
    });
  });
});
