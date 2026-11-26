import { SvgOutlineNode } from '../../src/outline/SvgOutlineNode';
import { SvgOutlineParser } from '../../src/outline/SvgOutlineParser';
import { Fixtures } from '../helpers/Fixtures';

const parser = new SvgOutlineParser();

function labels(nodes: readonly SvgOutlineNode[]): string[] {
  return nodes.map((node) => node.getLabel());
}

describe('SvgOutlineParser', () => {
  describe('层级结构', () => {
    it('解析示例文件，保留 svg -> g -> 图元 的嵌套层级', () => {
      const roots = parser.parse(Fixtures.read('example.svg'));

      expect(roots).toHaveLength(1);
      const svg = roots[0]!;
      expect(svg.getLabel()).toBe('svg');
      expect(labels(svg.children)).toEqual(['g#flow', 'g#decisions']);

      const flow = svg.children[0]!;
      expect(labels(flow.children)).toEqual(['rect#start', 'text', 'line#arrow1']);
    });

    it('无 id 的元素只显示标签名', () => {
      const roots = parser.parse(Fixtures.read('example.svg'));
      const text = roots[0]!.children[0]!.children[1]!;

      expect(text.getLabel()).toBe('text');
      expect(text.id).toBeNull();
    });

    it('id 为空串或纯空白时按无 id 处理', () => {
      expect(parser.parse('<svg><rect id=""/></svg>')[0]!.children[0]!.getLabel()).toBe('rect');
      expect(parser.parse('<svg><rect id="   "/></svg>')[0]!.children[0]!.getLabel()).toBe('rect');
    });

    it('支持单引号属性值', () => {
      const roots = parser.parse("<svg><g id='flow'/></svg>");
      expect(roots[0]!.children[0]!.getLabel()).toBe('g#flow');
    });

    it('保留标签名大小写与 XML 命名空间前缀', () => {
      const roots = parser.parse('<svg:svg><svg:g id="a"/></svg:svg>');
      expect(roots[0]!.getLabel()).toBe('svg:svg');
      expect(roots[0]!.children[0]!.getLabel()).toBe('svg:g#a');
    });
  });

  describe('定位信息', () => {
    it('rect#start 的 selectionRange 指向源码第 3 行（0 基 line 2）的起始标签', () => {
      const roots = parser.parse(Fixtures.read('example.svg'));
      const start = roots[0]!.children[0]!.children[0]!;

      expect(start.selectionRange.start.line).toBe(2);
      expect(start.selectionRange.start.character).toBe(4);
      expect(start.selectionRange.end.line).toBe(2);
      expect(start.selectionRange.end.character).toBe(68);
    });

    it('自闭合元素的 range 与 selectionRange 相同', () => {
      const node = parser.parse('<svg><rect id="a"/></svg>')[0]!.children[0]!;

      expect(node.range.start.line).toBe(node.selectionRange.start.line);
      expect(node.range.start.character).toBe(node.selectionRange.start.character);
      expect(node.range.end.line).toBe(node.selectionRange.end.line);
      expect(node.range.end.character).toBe(node.selectionRange.end.character);
    });

    it('多行元素的 range 覆盖整个元素起止标签', () => {
      const roots = parser.parse('<svg>\n  <g id="a">\n    <rect/>\n  </g>\n</svg>');
      const group = roots[0]!.children[0]!;

      expect(group.range.start.line).toBe(1);
      expect(group.range.start.character).toBe(2);
      expect(group.range.end.line).toBe(3);
      expect(group.range.end.character).toBe(6);
      expect(group.selectionRange.end.line).toBe(1);
      expect(group.selectionRange.end.character).toBe(12);
    });

    it('文本元素的 range 包含文本内容，selectionRange 只覆盖起始标签', () => {
      const text = parser.parse(Fixtures.read('example.svg'))[0]!.children[0]!.children[1]!;

      expect(text.selectionRange.end.character).toBe(24);
      expect(text.range.start.line).toBe(3);
      expect(text.range.end.line).toBe(3);
      expect(text.range.end.character).toBe(33);
    });

    it('自闭合根元素的 range 覆盖整个标签', () => {
      const svg = parser.parse('<svg/>')[0]!;

      expect(svg.getLabel()).toBe('svg');
      expect(svg.range.start).toEqual({ line: 0, character: 0 });
      expect(svg.range.end).toEqual({ line: 0, character: 6 });
    });

    it('CRLF 文档的行列位置正确', () => {
      const roots = parser.parse('<svg>\r\n  <g id="a">\r\n    <rect/>\r\n  </g>\r\n</svg>');
      const group = roots[0]!.children[0]!;

      expect(group.range.start.line).toBe(1);
      expect(group.range.start.character).toBe(2);
      expect(group.range.end.line).toBe(3);
      expect(group.range.end.character).toBe(6);
    });
  });

  describe('噪声与容错', () => {
    it('跳过 XML 声明、注释与 CDATA，且偏移量不受影响', () => {
      const source = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- 注释 -->\n'
        + '<svg>\n  <g id="g1"><![CDATA[if (a < b) x = 1;]]></g>\n</svg>';
      const roots = parser.parse(source);

      expect(labels(roots)).toEqual(['svg']);
      expect(labels(roots[0]!.children)).toEqual(['g#g1']);
      expect(roots[0]!.children[0]!.range.start.line).toBe(3);
      expect(roots[0]!.children[0]!.range.start.character).toBe(2);
    });

    it('跳过 DOCTYPE（含内部子集）', () => {
      const source = '<!DOCTYPE svg [ <!ENTITY x "y"> ]>\n<svg/>';
      expect(labels(parser.parse(source))).toEqual(['svg']);
    });

    it('根元素之后的注释不会影响解析，但根元素之外的真实文本会降级为空数组', () => {
      expect(labels(parser.parse('<svg/>\n<!-- tail -->'))).toEqual(['svg']);
      expect(parser.parse('<svg/>oops')).toEqual([]);
    });

    it('BOM 不影响解析', () => {
      const roots = parser.parse('\uFEFF<svg><rect id="a"/></svg>');
      expect(roots[0]!.children[0]!.getLabel()).toBe('rect#a');
    });

    it.each([
      ['标签不匹配', '<svg><g></svg>'],
      ['元素未闭合', '<svg><g>'],
      ['多余的结束标签', '</svg>'],
      ['多个根元素', '<svg/><svg/>'],
      ['根元素之前的文本', 'hello<svg/>'],
      ['属性引号未闭合', '<svg><rect id="a /></svg>'],
      ['属性缺少值', '<svg><rect id= /></svg>'],
      ['属性值没有引号', '<svg><rect id=a /></svg>'],
      ['标签未闭合', '<svg'],
      ['纯文本', 'not xml at all'],
      ['空字符串', ''],
      ['只有空白', '   \n\t  '],
      ['只有注释', '<!-- only a comment -->'],
      ['嵌套未闭合', '<svg><g id="x"></g>'],
      ['非法标签名', '<3/>'],
    ])('%s 时返回空数组且不抛异常', (_name, source) => {
      expect(() => parser.parse(source)).not.toThrow();
      expect(parser.parse(source)).toEqual([]);
    });
  });

  describe('内容编辑', () => {
    it('同一 parser 连续解析不同文本时结果随内容变化（无缓存）', () => {
      const before = parser.parse('<svg><rect id="a"/></svg>');
      const after = parser.parse('<svg><rect id="a"/><circle id="b"/></svg>');

      expect(labels(before[0]!.children)).toEqual(['rect#a']);
      expect(labels(after[0]!.children)).toEqual(['rect#a', 'circle#b']);
    });

    it('修改 id 后标签同步更新', () => {
      const updated = parser.parse('<svg><rect id="renamed"/></svg>');
      expect(updated[0]!.children[0]!.getLabel()).toBe('rect#renamed');
    });
  });
});
