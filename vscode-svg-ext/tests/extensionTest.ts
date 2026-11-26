import type * as vscode from 'vscode';
import { activate, deactivate } from '../src/extension';
import { fireConfigurationChange, reset, setConfiguration, state } from './fakes/vscode';
import { FakeCancellationToken } from './helpers/FakeCancellationToken';
import { FakeTextDocument } from './helpers/FakeTextDocument';
import { Fixtures } from './helpers/Fixtures';

function fakeContext(): vscode.ExtensionContext {
  return { subscriptions: [] as vscode.Disposable[] } as unknown as vscode.ExtensionContext;
}

describe('extension activation', () => {
  beforeEach(() => {
    reset();
  });

  it('activate 按 **/*.svg 注册大纲提供器，并注册文件装饰提供器', () => {
    const context = fakeContext();
    activate(context);

    expect(state.documentSymbolRegistrations).toHaveLength(1);
    expect(state.documentSymbolRegistrations[0]!.selector).toEqual({ pattern: '**/*.svg' });
    expect(state.fileDecorationProviders).toHaveLength(1);
    expect(state.configurationListeners).toHaveLength(1);
    expect(context.subscriptions).toHaveLength(4);
  });

  it('注册后的大纲提供器能真实解析示例文件', () => {
    activate(fakeContext());
    const registration = state.documentSymbolRegistrations[0]!;

    const symbols = registration.provider.provideDocumentSymbols(
      new FakeTextDocument(Fixtures.read('example.svg')),
      new FakeCancellationToken(),
    );

    expect(symbols).toHaveLength(1);
    expect(symbols[0]!.name).toBe('svg');
    const names = symbols[0]!.children.map((child) => child.name);
    expect(names).toEqual(['g#flow', 'g#decisions']);
    expect(symbols[0]!.kind).toBe(18);
  });

  it('注册后的装饰提供器为 .svg 返回 []，对 .txt 返回 undefined', () => {
    activate(fakeContext());
    const provider = state.fileDecorationProviders[0]!;

    expect(provider.provideFileDecoration({ scheme: 'file', path: '/work/diagram.svg' })?.badge).toBe('[]');
    expect(provider.provideFileDecoration({ scheme: 'file', path: '/work/note.txt' })).toBeUndefined();
  });

  it('配置变化后装饰立即按新配置返回', () => {
    activate(fakeContext());
    const provider = state.fileDecorationProviders[0]!;

    setConfiguration('svgExt', 'fileBadge.enabled', false);
    fireConfigurationChange('svgExt.fileBadge');

    expect(provider.provideFileDecoration({ scheme: 'file', path: '/work/diagram.svg' })).toBeUndefined();
  });

  it('dispose 全部 subscriptions 会注销两个 provider，deactivate 可安全调用', () => {
    const context = fakeContext();
    activate(context);

    for (const subscription of context.subscriptions) {
      subscription.dispose();
    }

    expect(state.documentSymbolRegistrations).toHaveLength(0);
    expect(state.fileDecorationProviders).toHaveLength(0);
    expect(state.configurationListeners).toHaveLength(0);
    expect(() => deactivate()).not.toThrow();
  });
});
