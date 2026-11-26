import { CliError } from "../../errors/CliError";
import { SvgParseError } from "../../errors/SvgParseError";
import { Box } from "./Box";
import { Rect } from "../../shapes/Rect";
import { Text } from "../../shapes/Text";
import type { Shape } from "../../core/Shape";
import type { ShapeAttributeRequest } from "../../extension/ShapeAttributeRequest";
import type { ShapePositionalRequest } from "../../extension/ShapePositionalRequest";
import type { ShapeProvider } from "../../extension/ShapeProvider";
import type { ShapeReadRequest } from "../../extension/ShapeReadRequest";

const USAGE =
  '用法：create box <id> <x> <y> <width> <height> "<标题>" [in <容器>]';

/**
 * box 的形状扩展点。
 *
 * 读回优先级高于内建 g；创建和读回都不依赖宿主装配，只使用公开领域类型。
 */
export class BoxShapeProvider implements ShapeProvider {
  getShapeName(): string {
    return "box";
  }

  getCreateNames(): readonly string[] {
    return ["box"];
  }

  getAddNames(): readonly string[] {
    return [];
  }

  getPriority(): number {
    return 1;
  }

  createFromPositional(request: ShapePositionalRequest): Shape {
    if (request.args.length !== 5) {
      throw new CliError(USAGE);
    }
    const x = this.number("x", request.args[0]!);
    const y = this.number("y", request.args[1]!);
    const width = this.number("width", request.args[2]!);
    const height = this.number("height", request.args[3]!);
    if (width <= 0) {
      throw new CliError("width 必须大于 0");
    }
    if (height <= 0) {
      throw new CliError("height 必须大于 0");
    }
    return Box.create(request.name, x, y, width, height, request.args[4] ?? "");
  }

  createFromAttributes(_request: ShapeAttributeRequest): Shape {
    throw new SvgParseError("box 暂不支持 add 语法");
  }

  canRead(request: ShapeReadRequest): boolean {
    return request.tag === "g" && request.attributes["data-kind"] === "box";
  }

  read(request: ShapeReadRequest): Shape {
    return new Box(request.name, request.style, request.attributes);
  }

  finalizeRead(shape: Shape): void {
    if (!(shape instanceof Box)) {
      throw new SvgParseError(`box 校验失败："${shape.getName()}" 不是 Box`);
    }
    this.requireChild(shape, "rect", `${shape.getName()}-rect`, Rect);
    this.requireChild(shape, "text", `${shape.getName()}-label`, Text);
  }

  private requireChild(
    box: Box,
    kind: "rect" | "text",
    name: string,
    type: typeof Rect | typeof Text,
  ): void {
    const matches = box.getChildren().filter((child) => child.getName() === name);
    if (matches.length === 0) {
      throw new SvgParseError(`box "${box.getName()}" 缺少必要子部件 "${name}"`);
    }
    if (matches.length > 1) {
      throw new SvgParseError(
        `box "${box.getName()}" 的必要子部件 "${name}" 重复`,
      );
    }
    if (!(matches[0] instanceof type)) {
      throw new SvgParseError(
        `box "${box.getName()}" 的必要子部件 "${name}" 必须是 ${kind}`,
      );
    }
  }

  private number(label: string, raw: string): number {
    if (raw.trim() === "") {
      throw new CliError(`${label} 必须是数字，收到："${raw}"`);
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new CliError(`${label} 必须是数字，收到："${raw}"`);
    }
    return value;
  }
}
