import { OutlineSyntaxError } from './OutlineSyntaxError';
import { TagKind, TagToken } from './TagToken';

const TAG_NAME_PATTERN = /^[A-Za-z_:][A-Za-z0-9_:.\-]*$/;

/**
 * 一个只认「标签骨架」的 XML 词法扫描器：
 * - 记录每个标签在源文本中的起止偏移，供 Range 计算使用；
 * - 跳过注释、处理指令（含 <?xml ?>）、DOCTYPE 与 CDATA，但不删除它们，
 *   因此偏移量始终与编辑器中的原文一致；
 * - 任何不合法输入都抛出 OutlineSyntaxError，由上层统一降级。
 */
export class XmlTagScanner {
  public scan(source: string): readonly TagToken[] {
    const tokens: TagToken[] = [];
    let cursor = 0;

    while (cursor < source.length) {
      const open = source.indexOf('<', cursor);
      if (open === -1) {
        break;
      }

      if (source.startsWith('<!--', open)) {
        cursor = this.requireBlockEnd(source, open, '-->', '块注释未闭合');
        continue;
      }
      if (source.startsWith('<![CDATA[', open)) {
        cursor = this.requireBlockEnd(source, open, ']]>', 'CDATA 段未闭合');
        continue;
      }
      if (source.startsWith('<?', open)) {
        cursor = this.requireBlockEnd(source, open, '?>', '处理指令未闭合');
        continue;
      }
      if (source.startsWith('<!', open)) {
        const end = this.declarationEnd(source, open);
        if (end === -1) {
          throw new OutlineSyntaxError('DOCTYPE 或声明未闭合');
        }
        cursor = end;
        continue;
      }

      const token = this.readTag(source, open);
      tokens.push(token);
      cursor = token.end;
    }

    return tokens;
  }

  /**
   * 返回与 source 等长的文本：把所有注释/声明/CDATA 替换为空格（保留换行）。
   * 构建树时用它判断「根元素之外是否有真实文本」，同时不破坏偏移量。
   */
  public maskNoise(source: string): string {
    const masked = source.split('');
    let cursor = 0;

    while (cursor < source.length) {
      const open = source.indexOf('<', cursor);
      if (open === -1) {
        break;
      }

      let end = -1;
      if (source.startsWith('<!--', open)) {
        end = this.blockEnd(source, open, '-->');
      } else if (source.startsWith('<![CDATA[', open)) {
        end = this.blockEnd(source, open, ']]>');
      } else if (source.startsWith('<?', open)) {
        end = this.blockEnd(source, open, '?>');
      } else if (source.startsWith('<!', open)) {
        end = this.declarationEnd(source, open);
      }

      if (end === -1) {
        // 不是噪声块：跳过这个真实的 '<'，继续寻找后续注释/声明，最后返回已掩码的副本。
        cursor = open + 1;
        continue;
      }

      for (let index = open; index < end; index += 1) {
        if (masked[index] !== '\n') {
          masked[index] = ' ';
        }
      }
      cursor = end;
    }

    return masked.join('');
  }

  private requireBlockEnd(source: string, start: number, terminator: string, message: string): number {
    const end = this.blockEnd(source, start, terminator);
    if (end === -1) {
      throw new OutlineSyntaxError(`${message}（缺少 “${terminator}”）`);
    }
    return end;
  }

  private blockEnd(source: string, start: number, terminator: string): number {
    const index = source.indexOf(terminator, start);
    return index === -1 ? -1 : index + terminator.length;
  }

  private declarationEnd(source: string, start: number): number {
    let cursor = start + 2;
    let depth = 0;
    let quote = '';

    while (cursor < source.length) {
      const character = source.charAt(cursor);

      if (quote !== '') {
        if (character === quote) {
          quote = '';
        }
        cursor += 1;
        continue;
      }

      if (character === '"' || character === "'") {
        quote = character;
        cursor += 1;
        continue;
      }
      if (character === '[') {
        depth += 1;
        cursor += 1;
        continue;
      }
      if (character === ']') {
        depth = Math.max(0, depth - 1);
        cursor += 1;
        continue;
      }
      if (character === '>' && depth === 0) {
        return cursor + 1;
      }
      cursor += 1;
    }

    return -1;
  }

  private readTag(source: string, start: number): TagToken {
    let cursor = start + 1;
    let kind = TagKind.Open;

    if (source.charAt(cursor) === '/') {
      kind = TagKind.Close;
      cursor += 1;
    }

    const nameStart = cursor;
    while (cursor < source.length && isNameCharacter(source.charAt(cursor))) {
      cursor += 1;
    }

    const tagName = source.slice(nameStart, cursor);
    if (!TAG_NAME_PATTERN.test(tagName)) {
      throw new OutlineSyntaxError(`无效的标签名：“${tagName}”`);
    }

    let id: string | null = null;

    while (cursor < source.length) {
      const character = source.charAt(cursor);

      if (isWhitespace(character)) {
        cursor += 1;
        continue;
      }

      if (character === '>') {
        return new TagToken(kind, tagName, kind === TagKind.Close ? null : id, start, cursor + 1);
      }

      if (character === '/' && source.charAt(cursor + 1) === '>') {
        if (kind === TagKind.Close) {
          throw new OutlineSyntaxError(`结束标签 </${tagName}> 不能以 “/>” 收尾`);
        }
        return new TagToken(TagKind.SelfClosing, tagName, id, start, cursor + 2);
      }

      if (kind === TagKind.Close) {
        throw new OutlineSyntaxError(`结束标签 </${tagName}> 不能包含属性`);
      }

      const attribute = this.readAttribute(source, cursor);
      if (attribute.name === 'id') {
        const trimmed = attribute.value.trim();
        id = trimmed.length === 0 ? null : trimmed;
      }
      cursor = attribute.end;
    }

    throw new OutlineSyntaxError(`标签 <${tagName}> 未闭合`);
  }

  private readAttribute(
    source: string,
    start: number,
  ): { readonly name: string; readonly value: string; readonly end: number } {
    let cursor = start;

    while (
      cursor < source.length
      && !isWhitespace(source.charAt(cursor))
      && !'=/>'.includes(source.charAt(cursor))
    ) {
      cursor += 1;
    }

    const name = source.slice(start, cursor);
    if (name.length === 0) {
      throw new OutlineSyntaxError('属性名不能为空');
    }

    while (isWhitespace(source.charAt(cursor))) {
      cursor += 1;
    }

    if (source.charAt(cursor) !== '=') {
      throw new OutlineSyntaxError(`属性 ${name} 缺少 “=”`);
    }
    cursor += 1;

    while (isWhitespace(source.charAt(cursor))) {
      cursor += 1;
    }

    const quote = source.charAt(cursor);
    if (quote !== '"' && quote !== "'") {
      throw new OutlineSyntaxError(`属性 ${name} 的值必须使用引号包裹`);
    }
    cursor += 1;

    const valueStart = cursor;
    const closing = source.indexOf(quote, cursor);
    if (closing === -1) {
      throw new OutlineSyntaxError(`属性 ${name} 的引号未闭合`);
    }

    return { name, value: source.slice(valueStart, closing), end: closing + 1 };
  }
}

function isWhitespace(character: string): boolean {
  return character === ' '
    || character === '\t'
    || character === '\n'
    || character === '\r'
    || character === '\f';
}

function isNameCharacter(character: string): boolean {
  return /[A-Za-z0-9_:.\-]/.test(character);
}
