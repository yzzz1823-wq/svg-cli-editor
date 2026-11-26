import * as vscode from 'vscode';

/**
 * 读取本扩展的配置。每次调用都实时读取，保证设置面板修改后立即生效。
 */
export class FileBadgeSettings {
  public static readonly section = 'svgExt';
  public static readonly enabledKey = 'fileBadge.enabled';

  public isEnabled(): boolean {
    return vscode.workspace
      .getConfiguration(FileBadgeSettings.section)
      .get<boolean>(FileBadgeSettings.enabledKey, true);
  }
}
