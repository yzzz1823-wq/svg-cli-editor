import { SourcePosition } from './SourcePosition';

/**
 * 源码中的一段范围，语义与 vscode.Range 一致（半开区间 [start, end)）。
 */
export class SourceRange {
  public constructor(
    public readonly start: SourcePosition,
    public readonly end: SourcePosition,
  ) {}

  public contains(other: SourceRange): boolean {
    return !this.before(other.start) && !this.after(other.end);
  }

  private before(position: SourcePosition): boolean {
    return this.start.line > position.line
      || (this.start.line === position.line && this.start.character > position.character);
  }

  private after(position: SourcePosition): boolean {
    return this.end.line < position.line
      || (this.end.line === position.line && this.end.character < position.character);
  }
}
