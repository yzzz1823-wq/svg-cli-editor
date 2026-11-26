/** 目录项分类；符号链接与特殊文件统一归为 other，不跟随目标。 */
export type DirectoryEntryKind = "directory" | "file" | "other";

export interface DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;
}

/** 目录访问端口：命令只依赖该接口，测试用内存实现替换真实文件系统。 */
export interface DirectoryReader {
  readDirectory(path: string): readonly DirectoryEntry[];
}

export class DirectoryAccessError extends Error {
  constructor(
    readonly path: string,
    readonly reason: string,
  ) {
    super(`cannot read directory: ${path} (${reason})`);
    this.name = "DirectoryAccessError";
  }
}
