import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { createPluginContext } from "../../../src/extension/PluginContext";
import { Box } from "../../../src/plugins/box";
import { Group } from "../../../src/shapes/Group";
import {
  activateBuiltinPlugin,
  activatePluginsFromConfig,
} from "../../../src/plugins/loader/DefaultPlugins";
import { createCliHarness } from "../../helpers/CliHarness";
import { FakeOutputWriter } from "../../helpers/FakeOutputWriter";

const BOX_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">',
  '  <g id="n1" data-kind="box">',
  '    <rect id="n1-rect" x="120" y="100" width="160" height="60" fill="#4a90d9" stroke="#000000" stroke-width="1"/>',
  '    <text id="n1-label" x="200" y="130" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">开始</text>',
  "  </g>",
  "</svg>",
].join("\n");

const malformed = (body: string): string =>
  [
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">',
    '  <g id="n1" data-kind="box">',
    body,
    "  </g>",
    "</svg>",
  ].join("\n");

describe("box SVG round-trip", () => {
  it("保存为合法 SVG，并优先读回为 Box 后继续联动修改", () => {
    const saved = createCliHarness({ optionalPlugins: true });
    saved.executeLine('create box n1 120 100 160 60 "开始"');
    saved.executeLine("save out.svg");
    const svg = saved.writer.getContent("out.svg");
    expect(svg).toBe(BOX_SVG);

    const loaded = createCliHarness({
      optionalPlugins: true,
      files: { "out.svg": svg! },
    });
    loaded.executeLine("read out.svg");
    expect(loaded.output.all()).not.toContain("error:");
    expect(loaded.output.all()).not.toContain("提示：");

    const box = loaded.canvas.findShape("n1");
    expect(box).toBeInstanceOf(Box);
    const typed = box as Box;
    expect(typed.getRect().getWidth()).toBe(160);
    expect(typed.getLabel().getContent()).toBe("开始");

    loaded.executeLine("tree");
    expect(loaded.output.linesWritten().at(-1)).toContain("n1 [g] [box]");

    loaded.executeLine("set n1 width 200");
    expect(typed.getRect().getWidth()).toBe(200);
    expect(typed.getLabel().getX()).toBe(220);
    expect(loaded.manager.undoDepth()).toBe(1);

    loaded.executeLine("save out2.svg");
    const resaved = loaded.writer.getContent("out2.svg");
    expect(resaved).toContain('width="200"');
    expect(resaved).toContain('x="220"');
  });

  it("读回后立即再保存，内容保持稳定", () => {
    const loaded = createCliHarness({
      optionalPlugins: true,
      files: { "in.svg": BOX_SVG },
    });
    loaded.executeLine("read in.svg");
    loaded.executeLine("save out.svg");

    expect(loaded.writer.getContent("out.svg")).toBe(BOX_SVG);
  });

  const brokenCases: ReadonlyArray<readonly [string, string]> = [
    [
      "缺少 label",
      malformed(
        '    <rect id="n1-rect" x="0" y="0" width="10" height="10" fill="#4a90d9"/>',
      ),
    ],
    [
      "label 类型错误",
      malformed(
        [
          '    <rect id="n1-rect" x="0" y="0" width="10" height="10" fill="#4a90d9"/>',
          '    <circle id="n1-label" cx="5" cy="5" r="2" fill="#ffffff"/>',
        ].join("\n"),
      ),
    ],
    [
      "rect 类型错误",
      malformed(
        [
          '    <text id="n1-rect" x="0" y="0" fill="#4a90d9">R</text>',
          '    <text id="n1-label" x="5" y="5" fill="#ffffff">T</text>',
        ].join("\n"),
      ),
    ],
    [
      "重复 label",
      malformed(
        [
          '    <rect id="n1-rect" x="0" y="0" width="10" height="10" fill="#4a90d9"/>',
          '    <text id="n1-label" x="5" y="5" fill="#ffffff">A</text>',
          '    <text id="n1-label" x="5" y="5" fill="#ffffff">B</text>',
        ].join("\n"),
      ),
    ],
  ];

  it.each(brokenCases)("必要子部件%s时拒绝整个 read 且画布不变", (_name, svg) => {
    const harness = createCliHarness({
      optionalPlugins: true,
      files: { "broken.svg": svg },
    });
    harness.executeLine("create rect keep 0 0 1 1");
    const kept = harness.canvas.findShape("keep");

    harness.executeLine("read broken.svg");
    expect(harness.output.all()).toContain("error:");
    expect(harness.output.all()).toContain("box");
    expect(harness.canvas.findShape("keep")).toBe(kept);
    expect(harness.canvas.findShape("n1")).toBeNull();
  });

  it("禁用 box 插件时正常启动，并降级为普通 g 读回", () => {
    const enabled = createCliHarness({ optionalPlugins: true });
    enabled.executeLine('create box n1 120 100 160 60 "开始"');
    enabled.executeLine("save out.svg");
    const svg = enabled.writer.getContent("out.svg")!;

    const dir = mkdtempSync(path.join(tmpdir(), "svg-box-disabled-"));
    try {
      const configPath = path.join(dir, "plugins.config.json");
      writeFileSync(
        configPath,
        JSON.stringify({
          plugins: [
            { module: path.resolve(__dirname, "../../../src/plugins/stats") },
            { module: path.resolve(__dirname, "../../../src/plugins/dir") },
            {
              module: path.resolve(__dirname, "../../../src/plugins/box"),
              enabled: false,
            },
          ],
        }),
        "utf8",
      );

      const context = createPluginContext();
      const output = new FakeOutputWriter();
      activateBuiltinPlugin(context, output);
      expect(activatePluginsFromConfig(configPath, context, output)).toBe(true);
      expect(context.shapes.supportsCreate("box")).toBe(false);
      expect(output.all()).not.toContain("error:");

      const harness = createCliHarness({ pluginContext: context, files: { "in.svg": svg } });
      harness.executeLine("create rect r1 0 0 10 10");
      harness.executeLine("read in.svg");
      expect(harness.output.all()).not.toContain("error:");

      const shape = harness.canvas.findShape("n1");
      expect(shape).toBeInstanceOf(Group);
      expect(shape).not.toBeInstanceOf(Box);

      harness.executeLine("tree");
      const tree = harness.output.linesWritten().at(-1) ?? "";
      expect(tree).toContain("n1 [g]");
      expect(tree).not.toContain("[box]");

      harness.executeLine("save out.svg");
      const degraded = harness.writer.getContent("out.svg");
      expect(degraded).toContain('<g id="n1" data-kind="box">');
      expect(degraded).toContain('id="n1-rect"');
      expect(degraded).toContain('id="n1-label"');

      harness.executeLine('create box b1 0 0 10 10 "T"');
      expect(harness.output.linesWritten().at(-1)).toBe(
        "error: unknown shape type: box (is the plugin loaded?)",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
