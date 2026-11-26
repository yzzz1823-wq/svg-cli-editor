import { CliError } from "../errors/CliError";
import type { AttributePatch } from "../core/AttributePatch";

/** 把 set 的位置参数或旧式 键=值 参数翻译成类型化属性补丁。 */
export class AttributePatchParser {
  positional(attribute: string, raw: string): AttributePatch {
    switch (attribute) {
      case "x":
        return { x: this.number(raw, "x") };
      case "y":
        return { y: this.number(raw, "y") };
      case "width":
        return { width: this.number(raw, "width") };
      case "height":
        return { height: this.number(raw, "height") };
      case "cx":
        return { cx: this.number(raw, "cx") };
      case "cy":
        return { cy: this.number(raw, "cy") };
      case "r":
        return { radius: this.number(raw, "r") };
      case "rx":
        return { rx: this.number(raw, "rx") };
      case "ry":
        return { ry: this.number(raw, "ry") };
      case "x1":
        return { x1: this.number(raw, "x1") };
      case "y1":
        return { y1: this.number(raw, "y1") };
      case "x2":
        return { x2: this.number(raw, "x2") };
      case "y2":
        return { y2: this.number(raw, "y2") };
      case "text":
        return { text: raw };
      case "fill":
        return { fill: raw };
      case "stroke":
        return { stroke: raw === "none" ? null : raw };
      case "stroke-width":
        return { strokeWidth: this.number(raw, "stroke-width") };
      default:
        throw new CliError(`unknown attribute: ${attribute}`);
    }
  }

  fromPairs(pairs: readonly string[]): AttributePatch {
    let patch: AttributePatch = {};
    for (const pair of pairs) {
      const separator = pair.indexOf("=");
      if (separator <= 0) {
        throw new CliError(`属性格式应为 键=值：${pair}`);
      }
      const key = pair.slice(0, separator);
      const raw = pair.slice(separator + 1);
      patch = { ...patch, ...this.entry(key, raw) };
    }
    return patch;
  }

  private entry(key: string, raw: string): AttributePatch {
    switch (key) {
      case "x":
        return { x: this.number(raw, "x") };
      case "y":
        return { y: this.number(raw, "y") };
      case "width":
      case "w":
        return { width: this.number(raw, key) };
      case "height":
      case "h":
        return { height: this.number(raw, key) };
      case "cx":
        return { cx: this.number(raw, "cx") };
      case "cy":
        return { cy: this.number(raw, "cy") };
      case "radius":
      case "r":
        return { radius: this.number(raw, key) };
      case "rx":
        return { rx: this.number(raw, "rx") };
      case "ry":
        return { ry: this.number(raw, "ry") };
      case "x1":
        return { x1: this.number(raw, "x1") };
      case "y1":
        return { y1: this.number(raw, "y1") };
      case "x2":
        return { x2: this.number(raw, "x2") };
      case "y2":
        return { y2: this.number(raw, "y2") };
      case "text":
        return { text: raw };
      case "fill":
        return { fill: raw };
      case "stroke":
        return { stroke: raw === "none" ? null : raw };
      case "stroke-width":
      case "strokeWidth":
        return { strokeWidth: this.number(raw, key) };
      case "name":
      case "id":
        throw new CliError("不能修改图形名称（name/id 不可变）");
      default:
        throw new CliError(`不支持的属性：${key}`);
    }
  }

  private number(raw: string, label: string): number {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new CliError(`${label}必须是数字，收到："${raw}"`);
    }
    return value;
  }
}
