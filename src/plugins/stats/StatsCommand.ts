import { BaseCommand } from "../../command/BaseCommand";
import { CommandError } from "../../errors/CommandError";
import { Container } from "../../core/Container";
import type { Shape } from "../../core/Shape";
import type { OutputWriter } from "../../io/OutputWriter";

export interface DocumentStats {
  readonly counts: ReadonlyMap<string, number>;
  readonly total: number;
  readonly containers: number;
}

/** 深度优先遍历，保持子节点当前顺序与类型首次出现顺序。 */
export function collectDocumentStats(root: Container): DocumentStats {
  const counts = new Map<string, number>();
  let total = 0;
  let containers = 0;

  const visit = (shape: Shape): void => {
    if (shape instanceof Container) {
      containers += 1;
      for (const child of shape.getChildren()) {
        visit(child);
      }
      return;
    }
    const tag = shape.getTag();
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
    total += 1;
  };

  for (const child of root.getChildren()) {
    visit(child);
  }

  return { counts, total, containers };
}

export function formatDocumentStats(stats: DocumentStats): string {
  const parts = [...stats.counts].map(([tag, count]) => `${tag}: ${count}`);
  const summary = `(total ${stats.total}, containers ${stats.containers})`;
  return [...parts, summary].join("  ");
}

/** stats：只读统计当前文档，不进入 undo/redo 历史。 */
export class StatsCommand extends BaseCommand {
  constructor(
    private readonly root: Container,
    private readonly output: OutputWriter,
  ) {
    super("stats");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    this.output.writeLine(formatDocumentStats(collectDocumentStats(this.root)));
  }

  undo(): void {
    throw new CommandError("stats 是只读查询命令，不支持撤销");
  }
}
