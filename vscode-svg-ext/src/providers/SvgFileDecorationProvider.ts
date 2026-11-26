import * as vscode from 'vscode';
import { SvgPathMatcher } from '../path/SvgPathMatcher';
import { FileBadgeSettings } from '../settings/FileBadgeSettings';

/**
 * 只给「视图」附加展示信息，不修改文件本身。
 * 与经典 Decorator 的区别见 README 的 A.3 讨论。
 */
export class SvgFileDecorationProvider implements vscode.FileDecorationProvider, vscode.Disposable {
  public static readonly badge = '[]';

  private readonly emitter = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
  public readonly onDidChangeFileDecorations = this.emitter.event;

  public constructor(
    private readonly pathMatcher: SvgPathMatcher = new SvgPathMatcher(),
    private readonly settings: FileBadgeSettings = new FileBadgeSettings(),
  ) {}

  public provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (!this.settings.isEnabled()) {
      return undefined;
    }
    if (!this.pathMatcher.matches(uri.scheme, uri.path)) {
      return undefined;
    }
    return new vscode.FileDecoration(SvgFileDecorationProvider.badge);
  }

  /** 让 VSCode 重新查询所有文件装饰（配置变化时使用）。 */
  public refresh(): void {
    this.emitter.fire(undefined);
  }

  public dispose(): void {
    this.emitter.dispose();
  }
}
