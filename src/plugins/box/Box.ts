import { CommandError } from "../../errors/CommandError";
import { DEFAULT_SHAPE_STYLE } from "../../core/ShapeStyle";
import { Group } from "../../shapes/Group";
import { Rect } from "../../shapes/Rect";
import { Text } from "../../shapes/Text";
import type { Shape } from "../../core/Shape";
import type { ShapeStyle } from "../../core/ShapeStyle";
import type { SvgAttributes } from "../../core/SvgAttributes";

/** box 在读回时的标记属性；保存为合法 SVG 的 data-* 属性。 */
export const BOX_ATTRIBUTE = "data-kind";
export const BOX_KIND = "box";
export const BOX_RECT_SUFFIX = "-rect";
export const BOX_LABEL_SUFFIX = "-label";

const BOX_RECT_STYLE: ShapeStyle = {
  fill: "#4a90d9",
  stroke: "#000000",
  strokeWidth: 1,
};

const BOX_LABEL_STYLE: ShapeStyle = {
  fill: "#ffffff",
  stroke: null,
  strokeWidth: 1,
};

const BOX_LABEL_ATTRIBUTES: SvgAttributes = {
  "text-anchor": "middle",
  "dominant-baseline": "middle",
};

/**
 * 带边框和居中文字的复合图形。
 *
 * 继承 Group 以便直接复用 Container 关系、树渲染与 SVG 导出；
 * 通过 data-kind 属性让 box 插件在 read 时优先于内建 g 图形匹配。
 */
export class Box extends Group {
  constructor(
    name: string,
    style: ShapeStyle = DEFAULT_SHAPE_STYLE,
    attributes?: SvgAttributes,
  ) {
    super(name, style, { ...(attributes ?? {}), [BOX_ATTRIBUTE]: BOX_KIND });
  }

  /** 创建完整 box：背景矩形 + 居中文本。 */
  static create(
    name: string,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
  ): Box {
    const box = new Box(name);
    box.append(
      new Rect(`${name}${BOX_RECT_SUFFIX}`, x, y, width, height, BOX_RECT_STYLE),
    );
    box.append(
      new Text(
        `${name}${BOX_LABEL_SUFFIX}`,
        x + width / 2,
        y + height / 2,
        label,
        BOX_LABEL_STYLE,
        BOX_LABEL_ATTRIBUTES,
      ),
    );
    return box;
  }

  /** 必需背景矩形；读回校验与属性联动都依赖它。 */
  getRect(): Rect {
    const rect = this.getChildByName(this.rectName());
    if (!(rect instanceof Rect)) {
      throw new CommandError(
        `box "${this.getName()}" 缺少必要子部件 "${this.rectName()}"`,
      );
    }
    return rect;
  }

  /** 必需居中文本；读回校验与属性联动都依赖它。 */
  getLabel(): Text {
    const label = this.getChildByName(this.labelName());
    if (!(label instanceof Text)) {
      throw new CommandError(
        `box "${this.getName()}" 缺少必要子部件 "${this.labelName()}"`,
      );
    }
    return label;
  }

  /** 直接子节点是否恰好各有一个正确类型的 rect 与 text。 */
  hasRequiredChildren(): boolean {
    return this.hasSingleChild(this.rectName(), Rect) &&
      this.hasSingleChild(this.labelName(), Text);
  }

  /**
   * 禁止单独删除/移走仍挂在文档中的必要子部件。
   *
   * 已游离的 box 允许移除子部件：这让内核 ungroup 在摘除 group 之后
   * 仍能正常迁移子节点，避免把整个复合图形留在半拆解状态。
   */
  remove(child: Shape): void {
    const required =
      child.getName() === this.rectName() || child.getName() === this.labelName();
    if (required && this.getParent() !== null) {
      throw new CommandError(
        `box "${this.getName()}" 的必要子部件 "${child.getName()}" 不能单独删除或移动`,
      );
    }
    super.remove(child);
  }

  private rectName(): string {
    return `${this.getName()}${BOX_RECT_SUFFIX}`;
  }

  private labelName(): string {
    return `${this.getName()}${BOX_LABEL_SUFFIX}`;
  }

  private hasSingleChild(
    name: string,
    type: new (...args: never[]) => Shape,
  ): boolean {
    const matches = this.getChildren().filter((child) => child.getName() === name);
    return matches.length === 1 && matches[0] instanceof type;
  }
}
