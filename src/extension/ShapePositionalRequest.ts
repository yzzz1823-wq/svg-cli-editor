/** `create <类型> <名称> <位置参数...>` 的创建请求。 */
export interface ShapePositionalRequest {
  readonly type: string;
  readonly name: string;
  readonly args: readonly string[];
}
