import { readdirSync } from "node:fs";
import type {
  DirectoryEntry,
  DirectoryReader,
} from "./DirectoryReader";
import { DirectoryAccessError } from "./DirectoryReader";

/** Node 适配器：读取直接子项，包含隐藏项，不递归、不跟随符号链接。 */
export class NodeDirectoryReader implements DirectoryReader {
  readDirectory(directoryPath: string): readonly DirectoryEntry[] {
    try {
      return readdirSync(directoryPath, { withFileTypes: true })
        .filter((entry) => entry.name !== "." && entry.name !== "..")
        .map((entry) => ({
          name: entry.name,
          kind: entry.isDirectory()
            ? "directory"
            : entry.isFile()
              ? "file"
              : "other",
        }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new DirectoryAccessError(directoryPath, reason);
    }
  }
}
