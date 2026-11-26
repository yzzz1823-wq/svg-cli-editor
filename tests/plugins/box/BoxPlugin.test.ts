import * as path from "node:path";
import { createPluginContext } from "../../../src/extension/PluginContext";
import { loadPluginManifest } from "../../../src/plugins/loader/PluginManifest";
import {
  BoxAttributeHandler,
  BoxPlugin,
  BoxShapeProvider,
  BoxTreeDecorator,
} from "../../../src/plugins/box";
import boxPlugin from "../../../src/plugins/box";

const BOX_ENTRY = path.resolve(__dirname, "../../../src/plugins/box/index.ts");
const BOX_MODULE = "./src/plugins/box";

describe("BoxPlugin", () => {
  it("activate 注册 shape、decorator 与 attribute 三个扩展点", () => {
    const context = createPluginContext();
    new BoxPlugin().activate(context);

    expect(context.shapes.getProviders()).toHaveLength(1);
    expect(context.shapes.getProviders()[0]).toBeInstanceOf(BoxShapeProvider);
    expect(context.shapes.supportsCreate("box")).toBe(true);
    expect(context.shapes.supportsAdd("box")).toBe(false);

    expect(context.decorators.getDecorators()).toHaveLength(1);
    expect(context.decorators.getDecorators()[0]).toBeInstanceOf(BoxTreeDecorator);

    expect(context.attributes.getHandlers()).toHaveLength(1);
    expect(context.attributes.getHandlers()[0]).toBeInstanceOf(BoxAttributeHandler);
  });

  it("清单声明与注册名称完全一致", () => {
    const manifest = loadPluginManifest(BOX_ENTRY, BOX_MODULE);

    expect(manifest.name).toBe("@svgframe/plugin-shape-box");
    expect(manifest.contributes).toEqual({
      shapes: ["box"],
      commands: [],
      decorators: ["box-type-label"],
      attributes: ["box-attributes"],
    });
  });

  it("提供默认插件实例", () => {
    expect(boxPlugin).toBeInstanceOf(BoxPlugin);
    expect(boxPlugin.getName()).toBe("box");
  });
});
