import { AttributeHandlerRegistry } from "../../src/extension/AttributeHandlerRegistry";
import { Canvas } from "../../src/core/Canvas";
import { CommandFactory } from "../../src/cli/CommandFactory";
import { CommandManager } from "../../src/command/CommandManager";
import { CommandRegistry } from "../../src/extension/CommandRegistry";
import { DefaultContainerFactory } from "../../src/core/DefaultContainerFactory";
import { DefaultSvgElementFactory } from "../../src/parser/DefaultSvgElementFactory";
import { FakeOutputWriter } from "../helpers/FakeOutputWriter";
import { FakeTextFileStore } from "../helpers/FakeTextFileStore";
import { FakeTextFileWriter } from "../helpers/FakeTextFileWriter";
import { ShapeRegistry } from "../../src/extension/ShapeRegistry";
import { SvgExportVisitor } from "../../src/visitor/SvgExportVisitor";
import { SvgParser } from "../../src/parser/SvgParser";
import { SvgReader } from "../../src/parser/SvgReader";
import { TreeDecoratorRegistry } from "../../src/extension/TreeDecoratorRegistry";
import { Rect } from "../../src/shapes/Rect";

describe("可选扩展缺失时的缺省行为", () => {
  it("空注册表不会隐式提供内建能力", () => {
    const shapes = new ShapeRegistry();
    const commands = new CommandRegistry();
    const decorators = new TreeDecoratorRegistry();
    const attributes = new AttributeHandlerRegistry();

    expect(shapes.supportsCreate("rect")).toBe(false);
    expect(shapes.supportsAdd("rect")).toBe(false);
    expect(commands.getHandlers()).toEqual([]);
    expect(commands.getHelpLines()).toEqual([]);
    expect(decorators.decorate(new Rect("r1", 0, 0, 1, 1))).toBe("");
    expect(attributes.resolve(new Rect("r1", 0, 0, 1, 1), "fill")).toEqual([]);
  });

  it("只装内建插件时 Phase 1 能力完整，未注册命令明确报未知", () => {
    const canvas = new Canvas(new DefaultContainerFactory());
    canvas.init(800, 600);
    const shapeFactory = new DefaultSvgElementFactory();
    const output = new FakeOutputWriter();
    const factory = new CommandFactory(
      {
        canvas,
        shapeFactory,
        exportVisitor: new SvgExportVisitor(),
        fileWriter: new FakeTextFileWriter(),
        reader: new SvgReader(new SvgParser(shapeFactory), new FakeTextFileStore()),
        output,
        manager: new CommandManager(),
      },
      { commands: new CommandRegistry() },
    );

    expect(factory.findHandler("help")).toBeNull();
    expect(() => factory.create({ verb: "help", args: [] })).toThrow(/unknown command: help/);
    expect(factory.findHandler("create")).toBeNull();
  });
});
