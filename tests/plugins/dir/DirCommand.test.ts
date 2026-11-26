import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { DirCommand } from "../../../src/plugins/dir/DirCommand";
import { DirPlugin } from "../../../src/plugins/dir/index";
import { NodeDirectoryReader } from "../../../src/plugins/dir/NodeDirectoryReader";
import { createPluginContext } from "../../../src/extension/PluginContext";
import { activateBuiltinPlugin } from "../../../src/plugins/loader/DefaultPlugins";
import { createCliHarness } from "../../helpers/CliHarness";
import { FakeOutputWriter } from "../../helpers/FakeOutputWriter";
import type { DirectoryEntry, DirectoryReader } from "../../../src/plugins/dir/DirectoryReader";

const fakeReader = (entries: readonly DirectoryEntry[]): DirectoryReader => ({
  readDirectory: () => entries,
});

describe("dir 命令插件", () => {
  it("目录在前、文件在后，组内名称升序并保留隐藏项", () => {
    const output = new FakeOutputWriter();
    const command = new DirCommand(
      "/work",
      fakeReader([
        { name: ".", kind: "directory" },
        { name: "..", kind: "directory" },
        { name: "z.svg", kind: "file" },
        { name: "docs", kind: "directory" },
        { name: ".env", kind: "file" },
        { name: ".hidden", kind: "directory" },
        { name: "a.svg", kind: "file" },
        { name: "link", kind: "other" },
      ]),
      output,
    );

    command.execute();

    expect(output.linesWritten()).toEqual([
      "[DIR]  .hidden",
      "[DIR]  docs",
      "[FILE]  .env",
      "[FILE]  a.svg",
      "[FILE]  z.svg",
      "[OTHER]  link",
    ]);
  });

  it("空目录输出固定提示", () => {
    const output = new FakeOutputWriter();
    new DirCommand("/empty", fakeReader([]), output).execute();

    expect(output.linesWritten()).toEqual(["(empty directory)"]);
  });

  it("读取失败输出目录错误且会话仍可用", () => {
    const output = new FakeOutputWriter();
    const reader: DirectoryReader = {
      readDirectory: () => {
        throw new Error("permission denied");
      },
    };

    new DirCommand("/missing", reader, output).execute();

    expect(output.linesWritten()).toEqual(["error: cannot read directory: /missing"]);
  });

  it("无需文档即可执行，且不改变文档与撤销历史", () => {
    const context = createPluginContext();
    const output = new FakeOutputWriter();
    activateBuiltinPlugin(context, output);
    new DirPlugin(fakeReader([{ name: "demo.svg", kind: "file" }]), () => "/virtual").activate(context);
    const harness = createCliHarness({
      initializeDocument: false,
      pluginContext: context,
    });

    harness.executeLine("dir");

    expect(harness.canvas.hasDocument()).toBe(false);
    expect(harness.output.linesWritten()).toContain("[FILE]  demo.svg");
    expect(harness.manager.undoDepth()).toBe(0);
    expect(harness.manager.redoDepth()).toBe(0);
  });

  it("dir 自动出现在 help 中", () => {
    const context = createPluginContext();
    const output = new FakeOutputWriter();
    activateBuiltinPlugin(context, output);
    new DirPlugin(fakeReader([]), () => "/virtual").activate(context);
    const harness = createCliHarness({ pluginContext: context });

    harness.executeLine("help");

    expect(harness.output.linesWritten().join("\n")).toContain("  dir");
  });

  it("dir 不接受参数", () => {
    const context = createPluginContext();
    const output = new FakeOutputWriter();
    activateBuiltinPlugin(context, output);
    new DirPlugin(fakeReader([]), () => "/virtual").activate(context);
    const harness = createCliHarness({ pluginContext: context });

    harness.executeLine("dir extra");

    expect(harness.output.linesWritten().at(-1)).toBe("error: 用法：dir");
  });

  it("真实文件系统适配器读取临时目录", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "svg-cli-dir-"));
    try {
      mkdirSync(path.join(directory, "nested"));
      writeFileSync(path.join(directory, "b.svg"), "<svg/>");
      writeFileSync(path.join(directory, "a.svg"), "<svg/>");
      writeFileSync(path.join(directory, ".hidden"), "x");
      const before = readdirSync(directory).sort();

      const output = new FakeOutputWriter();
      new DirCommand(directory, new NodeDirectoryReader(), output).execute();

      expect(output.linesWritten()).toEqual([
        "[DIR]  nested",
        "[FILE]  .hidden",
        "[FILE]  a.svg",
        "[FILE]  b.svg",
      ]);
      expect(readdirSync(directory).sort()).toEqual(before);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("真实文件系统适配器对文件路径报告读取失败", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "svg-cli-dir-"));
    const file = path.join(directory, "not-a-directory");
    try {
      writeFileSync(file, "x");
      const output = new FakeOutputWriter();
      new DirCommand(file, new NodeDirectoryReader(), output).execute();

      expect(output.linesWritten()).toEqual([`error: cannot read directory: ${file}`]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
