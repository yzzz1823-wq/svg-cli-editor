import { SvgPathMatcher } from '../../src/path/SvgPathMatcher';

describe('SvgPathMatcher', () => {
  const matcher = new SvgPathMatcher();

  it.each([
    ['/work/diagram.svg'],
    ['/work/DIAGRAM.SVG'],
    ['/work/a.b.svg'],
    ['C:\\work\\diagram.svg'],
  ])('本地 SVG 文件 %s 需要标记', (path) => {
    expect(matcher.matches('file', path)).toBe(true);
  });

  it.each([
    ['/work/note.txt'],
    ['/work/diagram.svg.txt'],
    ['/work/diagram.svgx'],
    ['/work/folder/'],
    ['/work/.svg'],
    [''],
  ])('非 SVG 文件或目录 %s 不标记', (path) => {
    expect(matcher.matches('file', path)).toBe(false);
  });

  it('非 file 方案不标记', () => {
    expect(matcher.matches('untitled', '/work/diagram.svg')).toBe(false);
    expect(matcher.matches('vscode-remote', '/work/diagram.svg')).toBe(false);
  });
});
