import { LineIndex } from './LineIndex';
import { OutlineSyntaxError } from './OutlineSyntaxError';
import { SourceRange } from './SourceRange';
import { SvgOutlineNode } from './SvgOutlineNode';
import { TagKind, TagToken } from './TagToken';

interface OpenFrame {
  readonly tagName: string;
  readonly id: string | null;
  readonly start: number;
  readonly selectionEnd: number;
  readonly children: SvgOutlineNode[];
}

/**
 * 把扁平的标签序列装配成元素树。输入是「已把注释/声明/CDATA 掩码为空格」、
 * 与原文等长的文本，因此所有偏移量都可直接用于 Range。
 *
 * 与 Phase 1 的 SvgParser 不同，这里只做结构校验（单根、标签配对、根外文本），
 * 不校验 SVG 属性语义——大纲只需要结构。
 */
export class SvgOutlineTreeBuilder {
  public build(
    maskedSource: string,
    tokens: readonly TagToken[],
    lineIndex: LineIndex,
  ): readonly SvgOutlineNode[] {
    if (tokens.length === 0) {
      return [];
    }

    const firstToken = tokens[0]!;
    this.assertBlank(maskedSource.slice(0, firstToken.start), '根元素之前存在无法归属的文本');

    const roots: SvgOutlineNode[] = [];
    const stack: OpenFrame[] = [];
    let previousEnd = firstToken.start;

    for (const token of tokens) {
      if (stack.length === 0) {
        this.assertBlank(maskedSource.slice(previousEnd, token.start), '根元素之外存在文本');
      }
      previousEnd = token.end;

      switch (token.kind) {
        case TagKind.Open: {
          if (stack.length === 0 && roots.length > 0) {
            throw new OutlineSyntaxError('文档包含多个根元素');
          }
          stack.push({
            tagName: token.tagName,
            id: token.id,
            start: token.start,
            selectionEnd: token.end,
            children: [],
          });
          break;
        }
        case TagKind.SelfClosing: {
          this.assertSingleRoot(stack.length === 0, roots);
          const node = new SvgOutlineNode(
            token.tagName,
            token.id,
            this.range(token.start, token.end, lineIndex),
            this.range(token.start, token.end, lineIndex),
            [],
          );
          this.attach(node, stack, roots);
          break;
        }
        case TagKind.Close: {
          const frame = stack.pop();
          if (frame === undefined) {
            throw new OutlineSyntaxError(`多余的结束标签 </${token.tagName}>`);
          }
          if (frame.tagName !== token.tagName) {
            throw new OutlineSyntaxError(`标签不匹配：<${frame.tagName}> 与 </${token.tagName}>`);
          }
          const node = new SvgOutlineNode(
            frame.tagName,
            frame.id,
            this.range(frame.start, token.end, lineIndex),
            this.range(frame.start, frame.selectionEnd, lineIndex),
            frame.children,
          );
          this.attach(node, stack, roots);
          break;
        }
        default:
          throw new OutlineSyntaxError(`未知的标签类型：${String(token.kind)}`);
      }
    }

    if (stack.length > 0) {
      throw new OutlineSyntaxError(`元素未闭合：<${stack[stack.length - 1]!.tagName}>`);
    }
    this.assertBlank(maskedSource.slice(previousEnd), '根元素之后存在文本');
    if (roots.length !== 1) {
      throw new OutlineSyntaxError('文档必须且只能包含一个根元素');
    }

    return roots;
  }

  private assertSingleRoot(atRoot: boolean, roots: readonly SvgOutlineNode[]): void {
    if (atRoot && roots.length > 0) {
      throw new OutlineSyntaxError('文档包含多个根元素');
    }
  }

  private assertBlank(text: string, message: string): void {
    if (text.trim().length > 0) {
      throw new OutlineSyntaxError(message);
    }
  }

  private attach(
    node: SvgOutlineNode,
    stack: readonly OpenFrame[],
    roots: SvgOutlineNode[],
  ): void {
    if (stack.length === 0) {
      roots.push(node);
      return;
    }
    stack[stack.length - 1]!.children.push(node);
  }

  private range(startOffset: number, endOffset: number, lineIndex: LineIndex): SourceRange {
    return new SourceRange(lineIndex.positionAt(startOffset), lineIndex.positionAt(endOffset));
  }
}
