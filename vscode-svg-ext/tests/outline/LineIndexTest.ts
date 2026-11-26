import { LineIndex } from '../../src/outline/LineIndex';

describe('LineIndex', () => {
  it('把 LF 文档的偏移量换算为行列位置', () => {
    const index = new LineIndex('abc\ndef\nghi');

    expect(index.positionAt(0)).toEqual({ line: 0, character: 0 });
    expect(index.positionAt(2)).toEqual({ line: 0, character: 2 });
    expect(index.positionAt(4)).toEqual({ line: 1, character: 0 });
    expect(index.positionAt(8)).toEqual({ line: 2, character: 0 });
    expect(index.positionAt(11)).toEqual({ line: 2, character: 3 });
  });

  it('CRLF 文档中 CR 计入上一行长度，换行后从新行 0 列开始', () => {
    const index = new LineIndex('abc\ndef\r\nghi');

    expect(index.positionAt(3)).toEqual({ line: 0, character: 3 });
    expect(index.positionAt(4)).toEqual({ line: 1, character: 0 });
    expect(index.positionAt(7)).toEqual({ line: 1, character: 3 });
    expect(index.positionAt(9)).toEqual({ line: 2, character: 0 });
    expect(index.positionAt(12)).toEqual({ line: 2, character: 3 });
  });

  it('越界偏移量被夹取到文档范围内', () => {
    const index = new LineIndex('abc\ndef');

    expect(index.positionAt(-5)).toEqual({ line: 0, character: 0 });
    expect(index.positionAt(999)).toEqual({ line: 1, character: 3 });
  });

  it('统计行数（以换行符结尾时多一个空行）', () => {
    expect(new LineIndex('a\nb\n').lineCount).toBe(3);
    expect(new LineIndex('a\nb').lineCount).toBe(2);
    expect(new LineIndex('').lineCount).toBe(1);
  });
});
