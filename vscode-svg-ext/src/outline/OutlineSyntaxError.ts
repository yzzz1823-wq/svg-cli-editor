/**
 * 大纲解析内部的语法错误。只在纯逻辑层内部使用，
 * 边界层（SvgOutlineParser）会捕获它并降级为空大纲。
 */
export class OutlineSyntaxError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'OutlineSyntaxError';
  }
}
