import type { Shape } from "../core/Shape";
import type { AttributeAssignment } from "./AttributeAssignment";
import type { AttributeComposition } from "./AttributeComposition";
import type { AttributeTransaction } from "./AttributeTransaction";

/**
 * 属性语义扩展点：对某类图形/属性做领域化修改。
 *
 * handler 只通过 transaction.set 改属性，由事务统一负责快照、回滚与一次 set 事件。
 */
export interface AttributeHandler {
  getName(): string;
  handles(target: Shape, attribute: string): boolean;
  getPriority(): number;
  getComposition(): AttributeComposition;
  apply(target: Shape, assignment: AttributeAssignment, transaction: AttributeTransaction): void;
}
