import { SourceRange } from './SourceRange';

/**
 * 大纲树中的一个元素节点，不可变。
 * range 覆盖整个元素（起始标签的 '<' 到结束标签的 '>'），
 * selectionRange 覆盖起始标签，用于「点击跳转并高亮」。
 */
export class SvgOutlineNode {
  public readonly children: readonly SvgOutlineNode[];

  public constructor(
    public readonly tagName: string,
    public readonly id: string | null,
    public readonly range: SourceRange,
    public readonly selectionRange: SourceRange,
    children: readonly SvgOutlineNode[] = [],
  ) {
    this.children = [...children];
  }

  public getLabel(): string {
    return this.id === null ? this.tagName : `${this.tagName}#${this.id}`;
  }
}
