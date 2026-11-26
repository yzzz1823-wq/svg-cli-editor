import { BaseCommand } from "../../command/BaseCommand";
import { CommandError } from "../../errors/CommandError";
import type { DirectoryEntry, DirectoryReader } from "./DirectoryReader";
import type { OutputWriter } from "../../io/OutputWriter";

const GROUP_ORDER: Readonly<Record<DirectoryEntry["kind"], number>> = {
  directory: 0,
  file: 1,
  other: 2,
};

const MARKER: Readonly<Record<DirectoryEntry["kind"], string>> = {
  directory: "[DIR]",
  file: "[FILE]",
  other: "[OTHER]",
};

function byName(left: DirectoryEntry, right: DirectoryEntry): number {
  if (left.name < right.name) {
    return -1;
  }
  if (left.name > right.name) {
    return 1;
  }
  return 0;
}

/** 稳定排序：目录、文件、其他分组，组内名称升序。 */
export function sortDirectoryEntries(
  entries: readonly DirectoryEntry[],
): readonly DirectoryEntry[] {
  return [...entries].sort((left, right) => {
    const group = GROUP_ORDER[left.kind] - GROUP_ORDER[right.kind];
    return group !== 0 ? group : byName(left, right);
  });
}

export function formatDirectoryEntries(
  entries: readonly DirectoryEntry[],
): readonly string[] {
  return entries.map((entry) => `${MARKER[entry.kind]}  ${entry.name}`);
}

/** dir：只读列出 CLI 进程当前工作目录的直接子项。 */
export class DirCommand extends BaseCommand {
  constructor(
    private readonly directory: string,
    private readonly reader: DirectoryReader,
    private readonly output: OutputWriter,
  ) {
    super("dir");
  }

  isUndoable(): boolean {
    return false;
  }

  execute(): void {
    let entries: readonly DirectoryEntry[];
    try {
      entries = this.reader.readDirectory(this.directory);
    } catch {
      this.output.writeLine(`error: cannot read directory: ${this.directory}`);
      return;
    }

    const visibleEntries = entries.filter(
      (entry) => entry.name !== "." && entry.name !== "..",
    );
    const sorted = sortDirectoryEntries(visibleEntries);
    if (sorted.length === 0) {
      this.output.writeLine("(empty directory)");
      return;
    }
    for (const line of formatDirectoryEntries(sorted)) {
      this.output.writeLine(line);
    }
  }

  undo(): void {
    throw new CommandError("dir 是只读查询命令，不支持撤销");
  }
}
