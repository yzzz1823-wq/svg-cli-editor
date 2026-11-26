import { SourcePosition } from './SourcePosition';

/**
 * 把字符偏移量换算成行列位置。以 '\n' 作为换行符，
 * 因此 LF 与 CRLF 文档都能得到正确结果（CR 计入上一行长度）。
 */
export class LineIndex {
  private readonly lineStarts: readonly number[];
  private readonly length: number;

  public constructor(source: string) {
    const starts: number[] = [0];
    for (let index = 0; index < source.length; index += 1) {
      if (source.charAt(index) === '\n') {
        starts.push(index + 1);
      }
    }
    this.lineStarts = starts;
    this.length = source.length;
  }

  public get lineCount(): number {
    return this.lineStarts.length;
  }

  public positionAt(offset: number): SourcePosition {
    const clamped = Math.max(0, Math.min(offset, this.length));
    const line = this.findLine(clamped);
    const lineStart = this.lineStarts[line] ?? 0;
    return new SourcePosition(line, clamped - lineStart);
  }

  private findLine(offset: number): number {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high + 1) / 2);
      const start = this.lineStarts[middle] ?? 0;
      if (start <= offset) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return low;
  }
}
