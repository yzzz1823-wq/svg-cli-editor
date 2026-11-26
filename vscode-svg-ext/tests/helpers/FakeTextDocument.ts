import type * as vscode from 'vscode';

/**
 * 只实现 provider 真正用到的 getText()，再通过一个显式转换点伪装成 TextDocument。
 */
export class FakeTextDocument {
  public constructor(private readonly text: string) {}

  public getText(): string {
    return this.text;
  }

  public asTextDocument(): vscode.TextDocument {
    return this as unknown as vscode.TextDocument;
  }
}
