import { LineIndex } from './LineIndex';
import { SvgOutlineNode } from './SvgOutlineNode';
import { SvgOutlineTreeBuilder } from './SvgOutlineTreeBuilder';
import { XmlTagScanner } from './XmlTagScanner';

/**
 * 大纲解析门面：任何残缺/不合法输入都降级为空数组，绝不向调用方抛异常。
 * 空文档、纯文本、只有注释的文档同样返回空数组。
 */
export class SvgOutlineParser {
  public constructor(
    private readonly scanner: XmlTagScanner = new XmlTagScanner(),
    private readonly builder: SvgOutlineTreeBuilder = new SvgOutlineTreeBuilder(),
  ) {}

  public parse(source: string): readonly SvgOutlineNode[] {
    try {
      const tokens = this.scanner.scan(source);
      const maskedSource = this.scanner.maskNoise(source);
      return this.builder.build(maskedSource, tokens, new LineIndex(source));
    } catch {
      return [];
    }
  }
}
