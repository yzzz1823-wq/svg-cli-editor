import { Box } from "./Box";
import type { Shape } from "../../core/Shape";
import type { TreeDecorator } from "../../extension/TreeDecorator";

/** 给 box 节点追加结构树类型标签；实例无状态，可安全用于任意文档。 */
export class BoxTreeDecorator implements TreeDecorator {
  getName(): string {
    return "box-type-label";
  }

  decorate(shape: Shape): string | null {
    return shape instanceof Box ? "[box]" : null;
  }
}
