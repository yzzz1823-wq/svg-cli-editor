import { PluginError } from "../errors/PluginError";
import type { CommandHandler } from "./CommandHandler";

/** 命令 handler 注册表：只做注册、查找与 help 聚合。 */
export class CommandRegistry {
  private readonly handlers: CommandHandler[] = [];
  private readonly byVerb = new Map<string, CommandHandler>();

  register(handler: CommandHandler): void {
    const names = [handler.getName(), ...handler.getAliases()];
    const seen = new Set<string>();
    for (const name of names) {
      if (seen.has(name) || this.byVerb.has(name)) {
        throw new PluginError(`duplicate registration: command/${name}`);
      }
      seen.add(name);
    }
    for (const name of names) {
      this.byVerb.set(name, handler);
    }
    this.handlers.push(handler);
  }

  find(verb: string): CommandHandler | null {
    return this.byVerb.get(verb) ?? null;
  }

  getHandlers(): readonly CommandHandler[] {
    return [...this.handlers];
  }

  getHelpLines(): readonly string[] {
    return this.handlers.flatMap((handler) => handler.getHelp());
  }
}
