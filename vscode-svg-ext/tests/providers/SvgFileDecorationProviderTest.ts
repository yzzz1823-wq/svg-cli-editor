import type * as vscode from 'vscode';
import { SvgPathMatcher } from '../../src/path/SvgPathMatcher';
import { SvgFileDecorationProvider } from '../../src/providers/SvgFileDecorationProvider';
import { FileBadgeSettings } from '../../src/settings/FileBadgeSettings';
import { reset, setConfiguration } from '../fakes/vscode';

function uri(scheme: string, path: string): vscode.Uri {
  return { scheme, path } as unknown as vscode.Uri;
}

describe('SvgFileDecorationProvider', () => {
  let provider: SvgFileDecorationProvider;

  beforeEach(() => {
    reset();
    provider = new SvgFileDecorationProvider(new SvgPathMatcher(), new FileBadgeSettings());
  });

  it('为 .svg 文件返回 [] 标记，且不设置颜色/提示', () => {
    const decoration = provider.provideFileDecoration(uri('file', '/work/diagram.svg'));

    expect(decoration).toBeDefined();
    expect(decoration?.badge).toBe('[]');
    expect(decoration?.color).toBeUndefined();
    expect(decoration?.tooltip).toBeUndefined();
  });

  it('扩展名大小写不敏感', () => {
    expect(provider.provideFileDecoration(uri('file', '/work/DIAGRAM.SVG'))?.badge).toBe('[]');
  });

  it('非 .svg 文件不返回装饰', () => {
    expect(provider.provideFileDecoration(uri('file', '/work/note.txt'))).toBeUndefined();
    expect(provider.provideFileDecoration(uri('file', '/work/diagram.svg.txt'))).toBeUndefined();
  });

  it('文件夹不返回装饰', () => {
    expect(provider.provideFileDecoration(uri('file', '/work/folder/'))).toBeUndefined();
    expect(provider.provideFileDecoration(uri('file', '/work/named.svg/'))).toBeUndefined();
  });

  it('非 file 方案不返回装饰', () => {
    expect(provider.provideFileDecoration(uri('untitled', '/work/diagram.svg'))).toBeUndefined();
  });

  it('配置关闭后不返回装饰，且实时读取配置', () => {
    setConfiguration('svgExt', 'fileBadge.enabled', false);

    expect(provider.provideFileDecoration(uri('file', '/work/diagram.svg'))).toBeUndefined();

    setConfiguration('svgExt', 'fileBadge.enabled', true);
    expect(provider.provideFileDecoration(uri('file', '/work/diagram.svg'))?.badge).toBe('[]');
  });

  it('refresh() 触发 onDidChangeFileDecorations，让 VSCode 重新查询装饰', () => {
    const received: unknown[] = [];
    const subscription = provider.onDidChangeFileDecorations((value) => received.push(value));

    provider.refresh();
    expect(received).toEqual([undefined]);

    subscription.dispose();
    provider.refresh();
    expect(received).toHaveLength(1);
  });
});
