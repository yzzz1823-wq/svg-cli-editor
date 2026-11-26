import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 读取仓库内 fixtures 目录下的示例文件，避免测试里复制粘贴大段 SVG。
 */
export class Fixtures {
  public static readonly directory = join(__dirname, '..', '..', 'fixtures');

  public static read(name: string): string {
    return readFileSync(join(Fixtures.directory, name), 'utf8');
  }
}
