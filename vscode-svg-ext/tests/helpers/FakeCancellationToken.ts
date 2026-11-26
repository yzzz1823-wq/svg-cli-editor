import type * as vscode from 'vscode';

/**
 * 只关心 isCancellationRequested 的取消令牌替身。
 */
export class FakeCancellationToken {
  public constructor(public isCancellationRequested = false) {}

  public asCancellationToken(): vscode.CancellationToken {
    return this as unknown as vscode.CancellationToken;
  }
}
