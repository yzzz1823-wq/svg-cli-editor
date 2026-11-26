import * as vscode from 'vscode';
import { SvgOutlineParser } from './outline/SvgOutlineParser';
import { SvgDocumentSymbolProvider } from './providers/SvgDocumentSymbolProvider';
import { SvgFileDecorationProvider } from './providers/SvgFileDecorationProvider';
import { FileBadgeSettings } from './settings/FileBadgeSettings';

/** 与任务要求一致：只匹配工作区内的 SVG 文件。 */
export const SVG_GLOB = '**/*.svg';

/**
 * 组合根：只负责创建对象、向 VSCode 注册 provider，并把 Disposable 交给宿主。
 * 生命周期完全由 VSCode 负责（activate 时注册，扩展停用时统一 dispose）。
 */
export function activate(context: vscode.ExtensionContext): void {
  const symbols = new SvgDocumentSymbolProvider(new SvgOutlineParser());
  const decorations = new SvgFileDecorationProvider();

  const symbolRegistration = vscode.languages.registerDocumentSymbolProvider(
    { pattern: SVG_GLOB },
    symbols,
  );
  const decorationRegistration = vscode.window.registerFileDecorationProvider(decorations);
  const configurationListener = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration(`${FileBadgeSettings.section}.fileBadge`)) {
      decorations.refresh();
    }
  });

  context.subscriptions.push(
    symbolRegistration,
    decorationRegistration,
    configurationListener,
    decorations,
  );
}

export function deactivate(): void {
  // 资源由 context.subscriptions 统一释放，这里无需额外动作。
}
