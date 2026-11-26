# ADR-0003：结构树行尾标签的状态、顺序与兼容

- 状态：已采纳（M2 接口 + M5 落地补充）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 5 节、`src/extension/TreeDecoratorRegistry.ts`、`doc/adr/0007-modified-star-dirty-semantics.md`

## 背景

Phase 1 的 `TreeRenderVisitor` 把每行格式写死为 `<name> [<tag>]`，`text` 额外带内容。
Phase 2 要求树行尾标签由插件提供，且**渲染器与内核无需因新增标签而改动**。
后续会接入 `modified-star`（未保存修改星号）与 `(box)`（复合图形标记），但本里程碑不实现它们。

## 决策

1. `TreeDecorator.decorate(shape: Shape): string | null` 只返回**行尾后缀**，不参与缩进、分支符号或行主体；
   返回 `null`/空串表示该行无标签。
2. `TreeDecoratorRegistry.decorate(shape)` 按**注册顺序**收集所有标签，过滤空值后用单个空格拼接。
   标签之间互不感知，不为彼此预留位置。
3. `TreeRenderVisitor` 构造时接收可选的 `TreeDecoratorRegistry`；`decorate(shape, label)` 在标签非空时追加
   ` ${suffix}`。没有注册表或没有标签时，输出与 Phase 1 逐字节一致。
4. 标签状态由 decorator **实例字段**持有，不写入 `Shape`、不放入全局 map；同一个 decorator 被多次渲染时
   自行维护状态。内核不提供 dirty 标志，也不广播“已保存”事件给 decorator。
5. 本阶段只交付注册表与渲染钩子；`modified-star` 的“哪些图形 dirty、是否向祖先传播”留到后续 ADR 决定，
   避免在没有命令/保存语义的情况下预设行为。

## 后果

- 新增标签只需注册 decorator，`TreeRenderVisitor` 不改；`tree` 命令的 `TreeCommand` 已把注册表传入。
- 多个标签的展示顺序等于注册顺序；组合根决定注册顺序，插件无法通过优先级插队（本阶段不提供 priority）。
- 无标签路径没有额外空格，Phase 1 的树输出 golden 测试原样通过。
- 代价：decorator 若需要“保存后清除”之类的跨命令状态，必须自行挂接 `CanvasObserver` 或由后续里程碑在
  组合根显式协调；本阶段不引入全局状态中心。

## M5 落地补充（2026-11-26）

M5 选择由组合根显式协调，而不是让每个 decorator 自己去猜保存时刻：

1. `src/extension/PluginHost.ts` 新增 `SaveEventSource`（`subscribe(listener)` 返回取消函数）与
   `PluginHost { canvas, saveEvents }`；`PluginContext.host` 为可选字段，保持旧测试与内建插件的四注册表
   字面上下文兼容。
2. 组合根先创建 `Canvas` 与 `SaveEventBus`，再 `createPluginContext({ canvas, saveEvents })`，真实
   `TextFileWriter` 在 `writeFileSync` 成功后 `publish()`。因此“保存成功”只有一个事实来源，插件不依赖
   `SaveCommand`/`CommandManager`。
3. `modified-star` 的 `decorate` 只装饰有父节点的形状；未保存判定、祖先传播、保存基线均在 decorator
   实例内完成，注册表仍按注册顺序拼接，不新增 priority。
4. `tree` 表头（`svg WxH`）不是 `Shape`，没有装饰点；规范中的 `svg (800x600) *` 只示意标签格式，
   M5 不为此修改渲染器。若未来需要根标记，应新增文档级扩展点，而不是让 decorator 返回完整行。

M5 的详细语义、被否方案与验证见 `doc/adr/0007-modified-star-dirty-semantics.md`。

## 备选方案

- **在 `TreeRenderVisitor` 中硬编码 `*` / `(box)`**：新增标签仍要改渲染器，违反扩展点目标，拒绝。
- **让 decorator 返回完整行**：会把缩进、分支符号和文本格式复制到每个插件，且容易与渲染器不一致，拒绝。
- **给 decorator 增加 priority**：当前只有两个未来标签，顺序可由组合根控制；过早增加排序键会让“谁先渲染”
  变成隐式契约，拒绝。后续若确有需要再以 ADR 扩展。
- **把 dirty 标记放进 `Shape`**：会污染领域模型，并让序列化可能意外带出 UI 状态，拒绝。

## 验证

- `tests/extension/TreeDecoratorRegistry.test.ts`：注册顺序、重复注册、空标签过滤、无标签时不变。
- `tests/visitor/TreeRenderVisitor.test.ts`（Phase 1）继续断言精确树文本。
- `tests/cli/CliGolden.test.ts` 锁定 `tree` 在默认装配下的逐字节输出。
- M5 追加：`tests/plugins/modified-star/ModifiedStarTreeDecorator.test.ts` 覆盖 `*` 状态机与祖先传播；
  `tests/plugins/box/BoxTreeDecorator.test.ts` 断言 `[box] *` 按注册顺序共存。
