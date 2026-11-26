/**
 * 最小化的 vscode 模块替身。jest.config.js 通过 moduleNameMapper 把 'vscode'
 * 指向本文件，因此扩展源码与测试都会拿到这里的实现。
 *
 * 注意：这里只实现本项目实际用到的 API，并额外暴露 state / reset 供测试断言。
 */

export enum SymbolKind {
  File = 0,
  Module = 1,
  Namespace = 2,
  Package = 3,
  Class = 4,
  Method = 5,
  Property = 6,
  Field = 7,
  Constructor = 8,
  Enum = 9,
  Interface = 10,
  Function = 11,
  Variable = 12,
  Constant = 13,
  String = 14,
  Number = 15,
  Boolean = 16,
  Array = 17,
  Object = 18,
  Key = 19,
  Null = 20,
  EnumMember = 21,
  Struct = 22,
  Event = 23,
  Operator = 24,
  TypeParameter = 25,
}

export class Position {
  public constructor(
    public readonly line: number,
    public readonly character: number,
  ) {}

  public isBefore(other: Position): boolean {
    return this.line < other.line
      || (this.line === other.line && this.character < other.character);
  }

  public isEqual(other: Position): boolean {
    return this.line === other.line && this.character === other.character;
  }
}

export class Range {
  public constructor(
    public readonly start: Position,
    public readonly end: Position,
  ) {}

  public contains(position: Position): boolean {
    return !position.isBefore(this.start) && !this.end.isBefore(position);
  }
}

export class DocumentSymbol {
  public children: DocumentSymbol[] = [];

  public constructor(
    public readonly name: string,
    public readonly detail: string,
    public readonly kind: number,
    public readonly range: Range,
    public readonly selectionRange: Range,
  ) {}
}

export class FileDecoration {
  public constructor(
    public readonly badge?: string,
    public readonly color?: unknown,
    public readonly tooltip?: string,
  ) {}
}

export type FakeListener<T> = (value: T) => void;

export class Disposable {
  private disposed = false;

  public constructor(private readonly onDispose?: () => void) {}

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.onDispose?.();
  }

  public get isDisposed(): boolean {
    return this.disposed;
  }
}

export class EventEmitter<T> {
  private readonly listeners: FakeListener<T>[] = [];

  public readonly event = (listener: FakeListener<T>): Disposable => {
    this.listeners.push(listener);
    return new Disposable(() => {
      const index = this.listeners.indexOf(listener);
      if (index >= 0) {
        this.listeners.splice(index, 1);
      }
    });
  };

  public fire(value: T): void {
    for (const listener of [...this.listeners]) {
      listener(value);
    }
  }

  public dispose(): void {
    this.listeners.length = 0;
  }

  public get listenerCount(): number {
    return this.listeners.length;
  }
}

export interface FakeUri {
  readonly scheme: string;
  readonly path: string;
}

export interface FakeTextDocumentLike {
  getText(): string;
}

export interface FakeCancellationTokenLike {
  readonly isCancellationRequested: boolean;
}

export interface FakeDocumentSymbol {
  readonly name: string;
  readonly detail: string;
  readonly kind: number;
  readonly range: Range;
  readonly selectionRange: Range;
  readonly children: readonly FakeDocumentSymbol[];
}

export interface FakeDocumentSymbolProvider {
  provideDocumentSymbols(
    document: FakeTextDocumentLike,
    token: FakeCancellationTokenLike,
  ): readonly FakeDocumentSymbol[];
}

export interface FakeFileDecorationProvider {
  provideFileDecoration(uri: FakeUri): FileDecoration | undefined;
}

export interface FakeConfigurationChangeEvent {
  affectsConfiguration(section: string): boolean;
}

export interface DocumentSymbolRegistration {
  readonly selector: unknown;
  readonly provider: FakeDocumentSymbolProvider;
}

export interface FakeConfiguration {
  get<T>(key: string, defaultValue: T): T;
}

export const state = {
  configuration: {} as Record<string, Record<string, unknown>>,
  documentSymbolRegistrations: [] as DocumentSymbolRegistration[],
  fileDecorationProviders: [] as FakeFileDecorationProvider[],
  configurationListeners: [] as Array<(event: FakeConfigurationChangeEvent) => void>,
};

export function reset(): void {
  state.configuration = {};
  state.documentSymbolRegistrations.length = 0;
  state.fileDecorationProviders.length = 0;
  state.configurationListeners.length = 0;
}

export function setConfiguration(section: string, key: string, value: unknown): void {
  const existing = state.configuration[section] ?? {};
  state.configuration[section] = { ...existing, [key]: value };
}

export function fireConfigurationChange(section: string): void {
  const event: FakeConfigurationChangeEvent = {
    affectsConfiguration: (changed) => changed === section || changed.startsWith(`${section}.`),
  };
  for (const listener of [...state.configurationListeners]) {
    listener(event);
  }
}

export const languages = {
  registerDocumentSymbolProvider(selector: unknown, provider: unknown): Disposable {
    const registration: DocumentSymbolRegistration = {
      selector,
      provider: provider as FakeDocumentSymbolProvider,
    };
    state.documentSymbolRegistrations.push(registration);
    return new Disposable(() => {
      const index = state.documentSymbolRegistrations.indexOf(registration);
      if (index >= 0) {
        state.documentSymbolRegistrations.splice(index, 1);
      }
    });
  },
};

export const window = {
  registerFileDecorationProvider(provider: unknown): Disposable {
    const typed = provider as FakeFileDecorationProvider;
    state.fileDecorationProviders.push(typed);
    return new Disposable(() => {
      const index = state.fileDecorationProviders.indexOf(typed);
      if (index >= 0) {
        state.fileDecorationProviders.splice(index, 1);
      }
    });
  },
};

export const workspace = {
  getConfiguration(section?: string): FakeConfiguration {
    const values = state.configuration[section ?? ''] ?? {};
    return {
      get<T>(key: string, defaultValue: T): T {
        return key in values ? (values[key] as T) : defaultValue;
      },
    };
  },
  onDidChangeConfiguration(listener: (event: FakeConfigurationChangeEvent) => void): Disposable {
    state.configurationListeners.push(listener);
    return new Disposable(() => {
      const index = state.configurationListeners.indexOf(listener);
      if (index >= 0) {
        state.configurationListeners.splice(index, 1);
      }
    });
  },
};
