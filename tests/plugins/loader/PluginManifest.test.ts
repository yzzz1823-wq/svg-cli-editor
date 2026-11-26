import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import {
  formatContributionSets,
  loadPluginManifest,
  PluginManifestError,
  sameNames,
} from "../../../src/plugins/loader/PluginManifest";

const withTempDir = (run: (directory: string) => void): void => {
  const directory = mkdtempSync(path.join(tmpdir(), "svg-cli-manifest-"));
  try {
    run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

describe("插件 manifest 读取", () => {
  it("读取最近的 package.json，缺失的 contributes 视为空集合", () => {
    withTempDir((directory) => {
      writeFileSync(path.join(directory, "plugin.js"), "");
      writeFileSync(
        path.join(directory, "package.json"),
        JSON.stringify({
          name: "fixture",
          main: "plugin.js",
          contributes: { commands: ["alpha"] },
        }),
      );

      const manifest = loadPluginManifest(path.join(directory, "plugin.js"), "./fixture");

      expect(manifest.name).toBe("fixture");
      expect(manifest.contributes.commands).toEqual(["alpha"]);
      expect(manifest.contributes.shapes).toEqual([]);
      expect(manifest.contributes.decorators).toEqual([]);
      expect(manifest.contributes.attributes).toEqual([]);
    });
  });

  it("找不到 package.json 时报告 manifest not found", () => {
    withTempDir((directory) => {
      writeFileSync(path.join(directory, "plugin.js"), "");

      expect(() => loadPluginManifest(path.join(directory, "plugin.js"), "./fixture"))
        .toThrow(new PluginManifestError("plugin manifest not found: ./fixture"));
    });
  });

  it("manifest JSON 无效时报告 invalid", () => {
    withTempDir((directory) => {
      writeFileSync(path.join(directory, "plugin.js"), "");
      writeFileSync(path.join(directory, "package.json"), "{");

      expect(() => loadPluginManifest(path.join(directory, "plugin.js"), "./fixture"))
        .toThrow(/plugin manifest invalid: \.\/fixture/);
    });
  });

  it("contributes 分类不是字符串数组时报告 invalid", () => {
    withTempDir((directory) => {
      writeFileSync(path.join(directory, "plugin.js"), "");
      writeFileSync(
        path.join(directory, "package.json"),
        JSON.stringify({ name: "fixture", contributes: { commands: "alpha" } }),
      );

      expect(() => loadPluginManifest(path.join(directory, "plugin.js"), "./fixture"))
        .toThrow(/contributes\.commands must be a string array/);
    });
  });

  it("嵌套模块从自身目录向上找到最近的 manifest", () => {
    withTempDir((directory) => {
      mkdirSync(path.join(directory, "dist"));
      writeFileSync(path.join(directory, "dist", "plugin.js"), "");
      writeFileSync(
        path.join(directory, "package.json"),
        JSON.stringify({ name: "nearest", contributes: {} }),
      );

      expect(loadPluginManifest(path.join(directory, "dist", "plugin.js"), "./fixture").name)
        .toBe("nearest");
    });
  });

  it("集合比较忽略顺序与重复项", () => {
    expect(sameNames(["a", "b"], ["b", "a", "a"])).toBe(true);
    expect(sameNames(["a"], ["a", "b"])).toBe(false);
    expect(formatContributionSets({
      shapes: ["b", "a"],
      commands: [],
      decorators: [],
      attributes: [],
    })).toBe("shapes=[a, b]; commands=[]; decorators=[]; attributes=[]");
  });
});
