import type * as vscode from 'vscode';
import { SymbolKind } from 'vscode';
import { SvgOutlineParser } from '../../src/outline/SvgOutlineParser';
import { SvgDocumentSymbolProvider } from '../../src/providers/SvgDocumentSymbolProvider';
import { FakeCancellationToken } from '../helpers/FakeCancellationToken';
import { FakeTextDocument } from '../helpers/FakeTextDocument';
import { Fixtures } from '../helpers/Fixtures';

const provider = new SvgDocumentSymbolProvider(new SvgOutlineParser());

function symbolsFor(source: string, cancelled = false): vscode.DocumentSymbol[] {
  return provider.provideDocumentSymbols(
    new FakeTextDocument(source).asTextDocument(),
    new FakeCancellationToken(cancelled).asCancellationToken(),
  );
}

function beforeOrEqual(left: vscode.Position, right: vscode.Position): boolean {
  return left.line < right.line || (left.line === right.line && left.character <= right.character);
}

function expectContained(outer: vscode.Range, inner: vscode.Range): void {
  expect(beforeOrEqual(outer.start, inner.start)).toBe(true);
  expect(beforeOrEqual(inner.end, outer.end)).toBe(true);
}

describe('SvgDocumentSymbolProvider', () => {
  it('输出嵌套的 DocumentSymbol 树，名称带 #id', () => {
    const symbols = symbolsFor(Fixtures.read('example.svg'));

    expect(symbols).toHaveLength(1);
    const svg = symbols[0]!;
    expect(svg.name).toBe('svg');
    expect(svg.detail).toBe('');
    expect(svg.kind).toBe(SymbolKind.Object);

    const flow = svg.children[0]!;
    expect(flow.name).toBe('g#flow');
    expect(flow.children.map((child) => child.name)).toEqual(['rect#start', 'text', 'line#arrow1']);

    const decisions = svg.children[1]!;
    expect(decisions.name).toBe('g#decisions');
    expect(decisions.children.map((child) => child.name)).toEqual(['rect']);
  });

  it('所有节点的 range 覆盖整个元素，selectionRange 覆盖起始标签', () => {
    const symbols = symbolsFor(Fixtures.read('example.svg'));
    const start = symbols[0]!.children[0]!.children[0]!;

    expect(start.range.start.line).toBe(2);
    expect(start.range.start.character).toBe(4);
    expect(start.range.end.line).toBe(2);
    expect(start.range.end.character).toBe(68);
    expect(start.selectionRange.start.line).toBe(2);
    expect(start.selectionRange.end.character).toBe(68);
  });

  it('父节点 range 包含子节点 range 与 selectionRange（面包屑与跳转的基础）', () => {
    const symbols = symbolsFor(Fixtures.read('example.svg'));

    for (const parent of symbols) {
      expectContained(parent.range, parent.selectionRange);
      for (const child of parent.children) {
        expectContained(parent.range, child.range);
        expectContained(parent.range, child.selectionRange);
        for (const grandChild of child.children) {
          expectContained(child.range, grandChild.range);
        }
      }
    }
  });

  it('自闭合元素的两个 Range 相同', () => {
    const symbols = symbolsFor('<svg><rect id="a"/></svg>');
    const rect = symbols[0]!.children[0]!;

    expect(rect.range.start.line).toBe(0);
    expect(rect.range.start.character).toBe(5);
    expect(rect.selectionRange.start.character).toBe(5);
    expect(rect.range.end.character).toBe(rect.selectionRange.end.character);
  });

  it('编辑后再次调用即返回最新内容（provider 无缓存）', () => {
    const before = symbolsFor('<svg><rect id="a"/></svg>');
    const after = symbolsFor('<svg><rect id="a"/><circle id="b"/></svg>');

    expect(before[0]!.children.map((child) => child.name)).toEqual(['rect#a']);
    expect(after[0]!.children.map((child) => child.name)).toEqual(['rect#a', 'circle#b']);
  });

  it('残缺 XML 返回空数组且不抛异常', () => {
    expect(symbolsFor(Fixtures.read('broken.svg'))).toEqual([]);
    expect(() => symbolsFor('<svg><g></svg>')).not.toThrow();
    expect(symbolsFor('<svg><g></svg>')).toEqual([]);
  });

  it('空文档返回空数组', () => {
    expect(symbolsFor('')).toEqual([]);
    expect(symbolsFor('   \n  ')).toEqual([]);
  });

  it('已取消的令牌返回空数组', () => {
    expect(symbolsFor(Fixtures.read('example.svg'), true)).toEqual([]);
  });

  it('读取文档内容抛出异常时也不把异常抛给 VSCode', () => {
    const throwingDocument = {
      getText(): string {
        throw new Error('boom');
      },
    } as unknown as vscode.TextDocument;

    const symbols = provider.provideDocumentSymbols(
      throwingDocument,
      new FakeCancellationToken().asCancellationToken(),
    );

    expect(symbols).toEqual([]);
  });
});
