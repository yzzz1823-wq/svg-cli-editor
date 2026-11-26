import { CliError } from "../../errors/CliError";
import { CommandError } from "../../errors/CommandError";
import { Box } from "./Box";
import type { AttributeAssignment } from "../../extension/AttributeAssignment";
import type { AttributeComposition } from "../../extension/AttributeComposition";
import type { AttributeHandler } from "../../extension/AttributeHandler";
import type { AttributeTransaction } from "../../extension/AttributeTransaction";
import type { Shape } from "../../core/Shape";
import type { Rect } from "../../shapes/Rect";
import type { Text } from "../../shapes/Text";

const SUPPORTED_ATTRIBUTES: ReadonlySet<string> = new Set([
  "x",
  "y",
  "width",
  "height",
  "label",
  "text",
  "fill",
  "stroke",
  "stroke-width",
]);

/**
 * box 的属性处理器。
 *
 * 所有子部件修改都交给 AttributeTransaction，成功时只产生一个 set 事件
 * 和一个 undo 单元；非法尺寸在写入后抛错，由事务整体回滚。
 */
export class BoxAttributeHandler implements AttributeHandler {
  getName(): string {
    return "box-attributes";
  }

  handles(target: Shape, attribute: string): boolean {
    return target instanceof Box && SUPPORTED_ATTRIBUTES.has(attribute);
  }

  getPriority(): number {
    return 10;
  }

  getComposition(): AttributeComposition {
    return "exclusive";
  }

  apply(
    target: Shape,
    assignment: AttributeAssignment,
    transaction: AttributeTransaction,
  ): void {
    if (!(target instanceof Box)) {
      throw new CommandError("box-attributes 只能用于 box");
    }
    const rect = target.getRect();
    const label = target.getLabel();
    switch (assignment.attribute) {
      case "x":
        this.move(rect, label, transaction, "x", this.number("x", assignment.value));
        return;
      case "y":
        this.move(rect, label, transaction, "y", this.number("y", assignment.value));
        return;
      case "width":
        this.resize(rect, label, transaction, "width", assignment.value);
        return;
      case "height":
        this.resize(rect, label, transaction, "height", assignment.value);
        return;
      case "label":
      case "text":
        transaction.set(label, { text: assignment.value });
        return;
      case "fill":
        transaction.set(rect, { fill: assignment.value });
        return;
      case "stroke":
        transaction.set(rect, {
          stroke: assignment.value === "none" ? null : assignment.value,
        });
        return;
      case "stroke-width":
        this.setStrokeWidth(rect, transaction, assignment.value);
        return;
      default:
        throw new CommandError(`box 不支持属性 "${assignment.attribute}"`);
    }
  }

  private move(
    rect: Rect,
    label: Text,
    transaction: AttributeTransaction,
    axis: "x" | "y",
    value: number,
  ): void {
    if (axis === "x") {
      transaction.set(rect, { x: value });
    } else {
      transaction.set(rect, { y: value });
    }
    this.recenter(rect, label, transaction);
  }

  private resize(
    rect: Rect,
    label: Text,
    transaction: AttributeTransaction,
    dimension: "width" | "height",
    raw: string,
  ): void {
    const value = this.number(dimension, raw);
    // 先写入再校验，确保非法尺寸确实触发“修改中途回滚”路径。
    if (dimension === "width") {
      transaction.set(rect, { width: value });
    } else {
      transaction.set(rect, { height: value });
    }
    if (value <= 0) {
      throw new CommandError(`${dimension} 必须大于 0`);
    }
    this.recenter(rect, label, transaction);
  }

  private setStrokeWidth(
    rect: Rect,
    transaction: AttributeTransaction,
    raw: string,
  ): void {
    const value = this.number("stroke-width", raw);
    if (value < 0) {
      throw new CommandError("stroke-width 必须大于等于 0");
    }
    transaction.set(rect, { strokeWidth: value });
  }

  private recenter(
    rect: Rect,
    label: Text,
    transaction: AttributeTransaction,
  ): void {
    transaction.set(label, {
      x: rect.getX() + rect.getWidth() / 2,
      y: rect.getY() + rect.getHeight() / 2,
    });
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
