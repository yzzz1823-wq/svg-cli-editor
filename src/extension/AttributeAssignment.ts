/** 一次属性修改的原始输入；由 handler 自行做领域化解析。 */
export interface AttributeAssignment {
  readonly attribute: string;
  readonly value: string;
}
