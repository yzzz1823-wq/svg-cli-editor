import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { createPluginContext } from "../../src/extension/PluginContext";
import { Box } from "../../src/plugins/box";
import {
  activateBuiltinPlugin,
  activatePluginsFromConfig,
} from "../../src/plugins/loader/DefaultPlugins";
import { createCliHarness } from "../helpers/CliHarness";
import { FakeOutputWriter } from "../helpers/FakeOutputWriter";

const ROOT_CONFIG = path.resolve(__dirname, "../../plugins.config.json");

describe("配置化插件装配", () => {
  it("禁用 dir 后命令不可用、help 收敛，内核仍正常", () => {
    const root = mkdtempSync(path.join(tmpdir(), "svg-cli-disabled-"));
    try {
      const configPath = path.join(root, "plugins.config.json");
      writeFileSync(
        configPath,
        JSON.stringify({
          plugins: [
            { module: path.resolve(__dirname, "../../src/plugins/stats") },
            { module: path.resolve(__dirname, "../../src/plugins/dir"), enabled: false },
          ],
        }),
      );
      const context = createPluginContext();
      const activationOutput = new FakeOutputWriter();
      activateBuiltinPlugin(context, activationOutput);
      expect(activatePluginsFromConfig(configPath, context, activationOutput)).toBe(true);

      const harness = createCliHarness({ pluginContext: context });
      harness.executeLine("help");
      const help = harness.output.linesWritten().join("\n");
      expect(help).toContain("  stats");
      expect(help).not.toContain("  dir");

      harness.executeLine("dir");
      expect(harness.output.linesWritten().at(-1)).toBe("error: unknown command: dir");

      harness.executeLine("create rect r1 0 0 10 10");
      expect(harness.canvas.findShape("r1")).not.toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("未加载的可选命令在无文档时也报告 unknown command", () => {
    const context = createPluginContext();
    activateBuiltinPlugin(context, new FakeOutputWriter());
    const harness = createCliHarness({
      initializeDocument: false,
      pluginContext: context,
    });

    harness.executeLine("stats");

    expect(harness.output.linesWritten().at(-1)).toBe("error: unknown command: stats");
  });

  it("代码装配与根配置装配产生相同会话输出", () => {
    const code = createCliHarness({ optionalPlugins: true });
    const config = createCliHarness({ configPath: ROOT_CONFIG });

    expect(code.output.linesWritten()).toEqual([]);
    expect(config.output.linesWritten()).toEqual([]);
    expect(code.context.shapes.supportsCreate("box")).toBe(true);
    expect(config.context.shapes.supportsCreate("box")).toBe(true);
    expect(
      config.context.decorators.getDecorators().map((decorator) => decorator.getName()),
    ).toEqual(
      expect.arrayContaining(["box-type-label", "modified-star"]),
    );

    for (const line of [
      "create rect r1 0 0 10 10",
      'create box n1 120 100 160 60 "开始"',
      "tree",
      "save out.svg",
      "tree",
      "set n1 width 200",
      "tree",
      "stats",
      "dir",
      "help",
    ]) {
      code.executeLine(line);
      config.executeLine(line);
    }

    expect(config.output.linesWritten()).toEqual(code.output.linesWritten());
    expect(config.canvas.findShape("n1")).toBeInstanceOf(Box);
  });

  it("配置语法无效时输出固定错误并回退到默认可选插件", () => {
    const root = mkdtempSync(path.join(tmpdir(), "svg-cli-invalid-"));
    try {
      const configPath = path.join(root, "plugins.config.json");
      writeFileSync(configPath, "{");
      const context = createPluginContext();
      const output = new FakeOutputWriter();
      activateBuiltinPlugin(context, output);

      expect(activatePluginsFromConfig(configPath, context, output)).toBe(false);

      expect(output.linesWritten()).toEqual(["error: invalid plugin config"]);
      expect(context.commands.find("stats")).not.toBeNull();
      expect(context.commands.find("dir")).not.toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("单个模块缺失时继续装配后续插件", () => {
    const root = mkdtempSync(path.join(tmpdir(), "svg-cli-missing-"));
    try {
      const configPath = path.join(root, "plugins.config.json");
      writeFileSync(
        configPath,
        JSON.stringify({
          plugins: [
            { module: "./missing-plugin" },
            { module: path.resolve(__dirname, "../../src/plugins/stats") },
          ],
        }),
      );
      const context = createPluginContext();
      const output = new FakeOutputWriter();
      activateBuiltinPlugin(context, output);

      expect(activatePluginsFromConfig(configPath, context, output)).toBe(true);

      expect(output.linesWritten()).toEqual(["error: plugin not found: ./missing-plugin"]);
      expect(context.commands.find("stats")).not.toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
