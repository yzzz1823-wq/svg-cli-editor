# ADR-0006：box 复合图形与三个扩展点的接入

- 状态：已采纳（Phase 2 里程碑 4）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 4、5 节，`phase_cli_1.md` 第 4.4 节，`src/plugins/box/`

## 背景

M2 已落地 `ShapeProvider`、`TreeDecorator`、`AttributeHandler` 与 `AttributeTransaction`，
M3 完成了配置装配与 `stats`/`dir` 两个命令插件。M4 要接入 `box` 复合图形，并在不修改
`TreeRenderVisitor`、`ShapeVisitor` 与命令内核的前提下同时满足：

1. `create box` 创建带背景矩形、居中文本的组合图形，并导出合法 SVG；
2. `tree` 在 box 行尾追加标记，普通 `g` 不受影响；
3. `set` 修改位置/尺寸/文本/样式时联动内部子部件，一次 `set` 只产生一个事件和一个 undo 单元；
4. 中途非法输入必须静默回滚，文档不变且不压入 undo 栈；
5. `read` 能从 `data-kind="box"` 标记还原完整 box，禁用插件时降级为普通 `g`。

规范 §5 的示例标签写作 `(box)`，本次验收明确要求 `[box]`。本 ADR 采用 `[box]`，
这是对示例字符的有意覆盖，不改变“行尾追加标签”的机制。

## 决策

### 1. `Box` 继承 `Group`，复用容器与 Visitor

`Box extends Group`，不新增 `ShapeVisitor.visitBox`。因此：

- `save` 仍走 `visitGroup`，输出标准 `<g>`；
- `tree`/`show`/控制台回显仍按 `g` 访问器工作；
- 组合、嵌套、父子指针、`translate`/`scale` 递归复用现有 `Container` 语义；
- 内核文件、`TreeRenderVisitor`、`ShapeVisitor` 与内建 provider 均无需修改。

代价是 `show` 与命令回显显示 `(g)` 而不是 `(box)`；若要独立展示类型，需要给 Visitor
增加 `visitBox`，本里程碑不接受这个内核改动。

### 2. `data-kind` 标记 + 更高优先级读回

`Box` 构造时强制写入 `data-kind="box"`。`BoxShapeProvider`：

- `getPriority() === 1`，高于内建 `GroupShapeProvider` 的 `0`；
- `canRead()` 仅在 `tag === "g"` 且 `data-kind === "box"` 时匹配；
- `read()` 返回空 `Box`，由 `SvgParser` 继续把子元素挂入；
- `finalizeRead()` 在子元素全部构建后校验，避免匹配到半个复合图形。

`data-kind` 不是 SVG 保留属性，导出器会原样输出，因此保存后仍是合法 SVG；浏览器会忽略它。

### 3. `finalizeRead` 原子校验，坏文件整次 read 拒绝

`finalizeRead` 要求直接子节点中恰好有一个 `<id>-rect`（`Rect`）和一个 `<id>-label`（`Text`），
允许额外子节点以支持嵌套 box。缺失、重复或类型错误抛出 `SvgParseError`；`SvgParser` 在
`Canvas.load` 之前失败，`ReadCommand` 不触碰现有画布，因此不会出现“半读入”的 box。

禁用 box 插件时，该文件由内建 `GroupShapeProvider` 读成普通 `Group`；`data-kind` 保留在
属性桶中，`tree` 无 `[box]`，再次 `save` 仍输出普通 `<g data-kind="box">`，CLI 正常启动。

### 4. 标记顺序：渲染器主体 + decorator 后缀

`BoxTreeDecorator.decorate()` 只对 `Box` 返回 `"[box]"`，其余返回 `null`。
`TreeDecoratorRegistry` 维持注册顺序拼接，故行为：

```text
n1 [g] [box]
```

`[g]` 来自既有 `TreeRenderVisitor` 的 `<name> [<tag>]` 主体，`[box]` 是插件后缀。
不修改渲染器，也不让装饰器复制主体或缩进。

### 5. 属性联动统一走 `AttributeTransaction`

`BoxAttributeHandler` 名称 `box-attributes`、优先级 `10`、组合规则 `exclusive`，支持：

| 属性 | 修改 | 联动 |
| --- | --- | --- |
| `x` / `y` | 背景矩形坐标 | 文本重算到 `rect.x + width/2`、`rect.y + height/2` |
| `width` / `height` | 背景尺寸（必须 > 0） | 文本重算到新几何中心 |
| `label` / `text` | 文本内容 | 仅文本 |
| `fill` / `stroke` / `stroke-width` | 背景样式 | 仅矩形 |

宽高先写入 `rect` 再做 `> 0` 校验，故意制造“修改中途失败”路径：`SetAttributeCommand`
捕获后调用 `transaction.rollback()`，事务按快照逆序恢复子部件，随后重新抛出错误。
`CommandManager` 只在 `execute()` 成功返回后入栈，故非法输入不产生 `set` 事件、不产生
undo 单元、不进入 redo 栈。合法输入则在 `commit()` 时对 box 自身调用一次
`canvas.setShapeAttributes(target, {})`，一次 `set` 只触发一个事件、只对应一个 undo 单元。

### 6. 必要子部件保护

`Box.remove(child)` 在 box 仍挂在文档中时拒绝删除/移走 `<id>-rect` 与 `<id>-label`，防止
`delete`/`addto`/`front`/`back` 等命令把复合图形拆成不完整状态。box 已游离时允许移除，
以便内核 `ungroupContainer` 在摘除容器后迁移子节点，不会半途失败。

已知边界（本里程碑接受，不做内核改动）：

- `ShapeProvider` 只拿到名称/参数，不持有 `Canvas`，无法在 `create` 前检查整棵新子树与文档的
  全局 id 冲突；根 id 冲突仍由 `Canvas.addShape` 拒绝；
- 非顶层 box 的 `ungroup` 仍按普通容器展开，顶层 box 由既有“不能 ungroup 顶层容器”规则拒绝；
- `move` 仍可单独平移必要子部件；要完全禁止需要更细的内核钩子；
- 旧式 `set <id> k=v` 走 `AttributePatchParser`，不经过 `AttributeHandler`，因此不会触发联动；
- `modified-star` 及其他装饰器不在本里程碑范围。

## 后果

- 新增能力集中在 `src/plugins/box/`，内核与内建插件零修改；`box` 通过默认代码装配与
  `plugins.config.json` 两条路径加载，manifest 声明 `shapes/commands/decorators/attributes`
  与实际注册一致。
- 禁用 box 只减少 `box` 创建、`[box]` 标签与联动能力，不影响六种内建图形、命令与文件读写。
- `create box` 的子 id 命名固定为 `<id>-rect` / `<id>-label`，读回校验依赖这个约定；若未来
  允许重命名必要子部件，需要同步修改 provider 与 ADR。
- 事务回滚只覆盖 handler 实际通过 `transaction.set()` 写入的子部件；handler 必须在首次写入前
  完成非数字等可在写前判定的校验，避免无谓事件。

## 备选方案

- **给 `ShapeVisitor` 增加 `visitBox`**：可让 `show`/回显显示 `(box)`，但违反“不修改内核”，拒绝。
- **用独立 `Box` 类复制 `Group` 的容器逻辑**：会重复父子指针、递归与遍历实现，拒绝。
- **把 `box` 读回实现成内建 `Group` 的属性分支**：把插件知识塞回内核，禁用插件后反而更复杂，拒绝。
- **在 `BoxShapeProvider.createFromPositional` 里检查全局 id**：provider 没有文档访问权，
  只能依赖命令层；本里程碑不为此扩展 `ShapeProvider` 接口，记录为边界。
- **在 `AttributeHandler` 中直接调用 `rect.applyPatch()`**：绕过事务快照，失败时无法整体回滚，
  且会多次触发事件，拒绝。

## 验证

- `tests/plugins/box/BoxPlugin.test.ts`：三个扩展点注册、manifest 名称/contributes、默认实例。
- `tests/plugins/box/BoxShapeProvider.test.ts`：几何/样式/锚点、嵌套创建、参数与尺寸校验、未加载插件。
- `tests/plugins/box/BoxTreeDecorator.test.ts`：仅 Box 返回 `[box]`、精确树文本、嵌套标记。
- `tests/plugins/box/BoxAttributeHandler.test.ts`：x/y/宽高联动、文本/样式、单事件单 undo、
  undo/redo、负值/零值中途回滚、非数字写前拒绝、必要子部件删除保护。
- `tests/plugins/box/BoxReadRoundTrip.test.ts`：保存→读回→再保存稳定、坏子部件整次 read 拒绝、
  禁用配置降级为 `Group` 且保留 `data-kind`、禁用后 `create box` 报 unknown shape type。
- `tests/plugins/ConfiguredAssembly.test.ts`：代码装配与根配置装配在 box 会话上逐字节一致。
- 全量 `npm test` 52 套件 / 365 用例通过；`npx tsc --noEmit` 0 报错。
