import { PluginError } from "../errors/PluginError";
import { SvgParseError } from "../errors/SvgParseError";
import type { Shape } from "../core/Shape";
import type { ShapeStyle } from "../core/ShapeStyle";
import type { SvgAttributes } from "../core/SvgAttributes";
import type { SvgElementFactory } from "../parser/SvgElementFactory";
import type { ShapeAttributeRequest } from "./ShapeAttributeRequest";
import type { ShapePositionalRequest } from "./ShapePositionalRequest";
import type { ShapeProvider } from "./ShapeProvider";
import type { ShapeReadRequest } from "./ShapeReadRequest";

interface RegisteredProvider {
  readonly provider: ShapeProvider;
  readonly order: number;
}

/**
 * 图形类型注册表：同时是解析器使用的 SvgElementFactory。
 *
 * 读回按 (priority desc, 注册序 asc) 选择首个 canRead 的 provider；
 * create/add 名各自建映射，因此可以保留 add svg / create svg 的历史差异。
 */
export class ShapeRegistry implements SvgElementFactory {
  private readonly providers: ShapeProvider[] = [];
  private readonly createNames = new Map<string, ShapeProvider>();
  private readonly addNames = new Map<string, ShapeProvider>();
  private readonly shapeNames = new Set<string>();
  private readonly createdBy = new WeakMap<Shape, ShapeProvider>();

  constructor(providers: readonly ShapeProvider[] = []) {
    for (const provider of providers) {
      this.register(provider);
    }
  }

  register(provider: ShapeProvider): void {
    const shapeName = provider.getShapeName();
    if (this.shapeNames.has(shapeName)) {
      throw new PluginError(`duplicate registration: shape/${shapeName}`);
    }
    const createNames = provider.getCreateNames();
    const addNames = provider.getAddNames();
    this.assertUniqueNames(createNames, this.createNames, shapeName);
    this.assertUniqueNames(addNames, this.addNames, shapeName);
    this.shapeNames.add(shapeName);
    for (const name of createNames) {
      this.createNames.set(name, provider);
    }
    for (const name of addNames) {
      this.addNames.set(name, provider);
    }
    this.providers.push(provider);
  }

  /** 移除某个 provider 及其名称映射；不存在时静默返回。 */
  unregister(provider: ShapeProvider): void {
    const index = this.providers.indexOf(provider);
    if (index < 0) {
      return;
    }
    this.providers.splice(index, 1);
    this.shapeNames.delete(provider.getShapeName());
    for (const [name, registered] of this.createNames) {
      if (registered === provider) {
        this.createNames.delete(name);
      }
    }
    for (const [name, registered] of this.addNames) {
      if (registered === provider) {
        this.addNames.delete(name);
      }
    }
  }

  supportsCreate(type: string): boolean {
    return this.createNames.has(type);
  }

  supportsAdd(type: string): boolean {
    return this.addNames.has(type);
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    const provider = this.createNames.get(request.type);
    if (provider === undefined) {
      throw new SvgParseError(`不支持的标签：<${request.type}>`);
    }
    return provider.createFromPositional(request);
  }

  createFromAttributes(request: ShapeAttributeRequest): Shape {
    const provider = this.addNames.get(request.type);
    if (provider === undefined) {
      throw new SvgParseError(`不支持的标签：<${request.type}>`);
    }
    return provider.createFromAttributes(request);
  }

  create(
    tag: string,
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    textContent = "",
  ): Shape {
    const request: ShapeReadRequest = { tag, name, attributes, style, textContent };
    for (const { provider } of this.candidates()) {
      if (!provider.canRead(request)) {
        continue;
      }
      const shape = provider.read(request);
      this.createdBy.set(shape, provider);
      return shape;
    }
    throw new SvgParseError(`不支持的标签：<${tag}>`);
  }

  finalizeRead(shape: Shape): void {
    const provider = this.createdBy.get(shape);
    if (provider === undefined) {
      return;
    }
    this.createdBy.delete(shape);
    provider.finalizeRead?.(shape);
  }

  getProviders(): readonly ShapeProvider[] {
    return [...this.providers];
  }

  private candidates(): readonly RegisteredProvider[] {
    return this.providers
      .map((provider, order) => ({ provider, order }))
      .sort((left, right) => {
        const byPriority = right.provider.getPriority() - left.provider.getPriority();
        return byPriority !== 0 ? byPriority : left.order - right.order;
      });
  }

  private assertUniqueNames(
    names: readonly string[],
    registry: ReadonlyMap<string, ShapeProvider>,
    shapeName: string,
  ): void {
    const seen = new Set<string>();
    for (const name of names) {
      if (seen.has(name) || registry.has(name)) {
        throw new PluginError(`duplicate registration: shape/${shapeName}`);
      }
      seen.add(name);
    }
  }
}
