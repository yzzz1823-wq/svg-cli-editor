import { CommandRegistry } from "../../src/extension/CommandRegistry";
import { createBuiltinCommandRegistry } from "../../src/plugins/builtin/BuiltinCommandPlugin";
import { FakeCommand } from "../helpers/FakeCommand";
import type { CommandContext } from "../../src/extension/CommandContext";
import type { CommandHandler } from "../../src/extension/CommandHandler";
import type { CommandRequest } from "../../src/extension/CommandRequest";
import type { ParsedInvocation } from "../../src/cli/ParsedInvocation";

class FakeHandler implements CommandHandler {
  constructor(
    private readonly name: string,
    private readonly aliases: readonly string[] = [],
    private readonly help: readonly string[] = [],
  ) {}

  getName(): string {
    return this.name;
  }

  getAliases(): readonly string[] {
    return this.aliases;
  }

  getHelp(): readonly string[] {
    return this.help;
  }

  requiresDocument(): boolean {
    return false;
  }

  create(_invocation: ParsedInvocation, _context: CommandContext): CommandRequest {
    return { command: new FakeCommand(this.name), execution: "direct", endsSession: false };
  }
}

describe("CommandRegistry", () => {
  it("按规范名与别名查找，并拒绝重复注册", () => {
    const registry = new CommandRegistry();
    const handler = new FakeHandler("move", ["translate"]);
    registry.register(handler);

    expect(registry.find("move")).toBe(handler);
    expect(registry.find("translate")).toBe(handler);
    expect(registry.find("nope")).toBeNull();

    expect(() => registry.register(new FakeHandler("translate"))).toThrow(
      /duplicate registration: command\/translate/,
    );
  });

  it("help 行按注册顺序聚合并保留空 help", () => {
    const registry = new CommandRegistry();
    registry.register(new FakeHandler("a", [], ["  a ..."]));
    registry.register(new FakeHandler("hidden", [], []));
    registry.register(new FakeHandler("b", [], ["  b ...", "  b2 ..."]));

    expect(registry.getHelpLines()).toEqual(["  a ...", "  b ...", "  b2 ..."]);
  });

  it("内置命令注册表覆盖 Phase 1 全部命令与别名", () => {
    const registry = createBuiltinCommandRegistry();

    expect(registry.getHandlers()).toHaveLength(20);
    expect(registry.getHelpLines()).toHaveLength(19);
    expect(registry.find("delete")).toBe(registry.find("remove"));
    expect(registry.find("move")).toBe(registry.find("translate"));
    expect(registry.find("exit")).toBe(registry.find("quit"));
    expect(registry.find("undo")).toBe(registry.find("redo"));
    expect(registry.find("add")).not.toBeNull();
    expect(registry.getHelpLines().some((line) => /^  add\s/.test(line))).toBe(false);
  });
});
