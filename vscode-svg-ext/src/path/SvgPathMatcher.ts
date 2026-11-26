/**
 * 决定哪些 URI 需要显示 [] 标记。纯规则，不依赖 vscode，便于单测。
 * 规则：本地 file 方案 + 文件名（不含目录）以 .svg 结尾（大小写不敏感）。
 * 以 '/' 结尾的 URI 视为目录，不显示标记。
 */
export class SvgPathMatcher {
  public matches(scheme: string, path: string): boolean {
    if (scheme !== 'file') {
      return false;
    }

    const normalized = path.replace(/\\/g, '/');
    if (normalized.length === 0 || normalized.endsWith('/')) {
      return false;
    }

    const lastSlash = normalized.lastIndexOf('/');
    const baseName = normalized.slice(lastSlash + 1);
    if (baseName.length === 0 || baseName === '.svg') {
      return false;
    }

    return baseName.toLowerCase().endsWith('.svg');
  }
}
