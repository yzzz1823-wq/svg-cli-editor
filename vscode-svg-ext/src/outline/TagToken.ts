export enum TagKind {
  Open = 'open',
  Close = 'close',
  SelfClosing = 'selfClosing',
}

/**
 * 一次词法扫描得到的标签单元。start/end 是相对源文本的字符偏移，
 * end 指向标签结束的 '>' 之后（半开区间）。
 */
export class TagToken {
  public constructor(
    public readonly kind: TagKind,
    public readonly tagName: string,
    public readonly id: string | null,
    public readonly start: number,
    public readonly end: number,
  ) {}
}
