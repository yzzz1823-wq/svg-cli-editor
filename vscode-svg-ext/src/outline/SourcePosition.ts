/**
 * 源码中的一个位置（0 基），语义与 vscode.Position 一致：
 * 偏移量以 UTF-16 代码单元计。
 */
export class SourcePosition {
  public constructor(
    public readonly line: number,
    public readonly character: number,
  ) {}

  public equals(other: SourcePosition): boolean {
    return this.line === other.line && this.character === other.character;
  }
}
