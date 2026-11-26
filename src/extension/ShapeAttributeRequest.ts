/** `add <类型> <名称> [属性=值 ...]` 的创建请求。 */
export interface ShapeAttributeRequest {
  readonly type: string;
  readonly name: string;
  readonly pairs: readonly string[];
}
