import * as vscode from 'vscode';
import { SourceRange } from '../outline/SourceRange';
import { SvgOutlineNode } from '../outline/SvgOutlineNode';
import { SvgOutlineParser } from '../outline/SvgOutlineParser';

/**
 * 把纯逻辑层的大纲节点适配成 VSCode 的 DocumentSymbol。
 * 适配只发生在这一层：SourceRange -> Range，SvgOutlineNode -> DocumentSymbol。
 */
export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  public constructor(private readonly parser: SvgOutlineParser = new SvgOutlineParser()) {}

  public provideDocumentSymbols(
    document: vscode.TextDocument,
    token: vscode.CancellationToken,
  ): vscode.DocumentSymbol[] {
    try {
      if (token.isCancellationRequested) {
        return [];
      }
      const nodes = this.parser.parse(document.getText());
      return nodes.map((node) => toDocumentSymbol(node));
    } catch {
      return [];
    }
  }
}

function toDocumentSymbol(node: SvgOutlineNode): vscode.DocumentSymbol {
  const symbol = new vscode.DocumentSymbol(
    node.getLabel(),
    '',
    vscode.SymbolKind.Object,
    toRange(node.range),
    toRange(node.selectionRange),
  );
  symbol.children = [...node.children].map((child) => toDocumentSymbol(child));
  return symbol;
}

function toRange(range: SourceRange): vscode.Range {
  return new vscode.Range(
    new vscode.Position(range.start.line, range.start.character),
    new vscode.Position(range.end.line, range.end.character),
  );
}
