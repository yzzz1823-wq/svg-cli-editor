import { CliError } from "../../../errors/CliError";
import { SvgParseError } from "../../../errors/SvgParseError";
import { DEFAULT_SHAPE_STYLE } from "../../../core/ShapeStyle";
import type { Shape } from "../../../core/Shape";
import type { ShapeStyle } from "../../../core/ShapeStyle";
import type { SvgAttributes } from "../../../core/SvgAttributes";
import type { ShapeAttributeRequest } from "../../../extension/ShapeAttributeRequest";
import type { ShapePositionalRequest } from "../../../extension/ShapePositionalRequest";
import type { ShapeProvider } from "../../../extension/ShapeProvider";
import type { ShapeReadRequest } from "../../../extension/ShapeReadRequest";

interface ParsedShapeData {
  readonly attributes: SvgAttributes;
  readonly style: ShapeStyle;
  readonly textContent: string;
}

/**
 * 内建图形 provider 的共同实现：
 * 统一解析 add 的 键=值 属性，并复用读回/属性创建路径。
 */
export abstract class BaseShapeProvider implements ShapeProvider {
  getPriority(): number {
    return 0;
  }

  getAddNames(): readonly string[] {
    return this.getCreateNames();
  }

  abstract getShapeName(): string;
  abstract getCreateNames(): readonly string[];
  abstract createFromPositional(request: ShapePositionalRequest): Shape;
  abstract canRead(request: ShapeReadRequest): boolean;

  createFromAttributes(request: ShapeAttributeRequest): Shape {
    const data = this.parsePairs(request.pairs);
    return this.build(request.name, data.attributes, data.style, data.textContent);
  }

  read(request: ShapeReadRequest): Shape {
    return this.build(
      request.name,
      request.attributes,
      request.style,
      request.textContent,
    );
  }

  protected abstract build(
    name: string,
    attributes: SvgAttributes,
    style: ShapeStyle,
    textContent: string,
  ): Shape;

  protected parsePairs(pairs: readonly string[]): ParsedShapeData {
    const attributes: Record<string, string> = {};
    let style: ShapeStyle = { ...DEFAULT_SHAPE_STYLE };
    let textContent = "";

    for (const pair of pairs) {
      const separator = pair.indexOf("=");
      if (separator <= 0) {
        throw new CliError(`属性格式应为 键=值：${pair}`);
      }
      const key = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      switch (key) {
        case "fill":
          style = { ...style, fill: value };
          break;
        case "stroke":
          style = { ...style, stroke: value === "none" ? null : value };
          break;
        case "stroke-width":
          style = { ...style, strokeWidth: this.number(value, "stroke-width") };
          break;
        case "text":
          textContent = value;
          break;
        case "w":
          attributes["width"] = value;
          break;
        case "h":
          attributes["height"] = value;
          break;
        case "radius":
          attributes["r"] = value;
          break;
        default:
          attributes[key] = value;
      }
    }

    return { attributes, style, textContent };
  }

  protected numberAttribute(
    attributes: SvgAttributes,
    attributeName: string,
    fallback = 0,
  ): number {
    const raw = attributes[attributeName];
    if (raw === undefined || raw.trim() === "") {
      return fallback;
    }
    const value = Number(raw.trim());
    if (!Number.isFinite(value)) {
      throw new SvgParseError(`属性 "${attributeName}" 不是合法数字："${raw}"`);
    }
    return value;
  }

  protected numericText(raw: string | undefined, label: string): string {
    if (raw === undefined) {
      throw new CliError(`缺少参数：${label}`);
    }
    this.number(raw, label);
    return raw;
  }

  protected number(raw: string, label: string): number {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new CliError(`${label}必须是数字，收到："${raw}"`);
    }
    return value;
  }

  protected requirePositionalCount(
    args: readonly string[],
    minimum: number,
    maximum: number,
    usage: string,
  ): void {
    if (args.length < minimum || args.length > maximum) {
      throw new CliError(`用法：${usage}`);
    }
  }

  protected requireExactCount(args: readonly string[], expected: number, usage: string): void {
    if (args.length !== expected) {
      throw new CliError(`用法：${usage}`);
    }
  }
}
