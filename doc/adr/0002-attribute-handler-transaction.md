# ADR-0002：属性处理器、事务与失败回滚

- 状态：已采纳（Phase 2 里程碑 2）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 3 节、`src/extension/AttributeTransaction.ts`

## 背景

Phase 1 的 `set` 只允许固定白名单（`fill`/`stroke`/`stroke-width` 与各类型几何键），
`SetAttributeCommand` 在 `execute()` 前对**目标图形**取一次 `captureState()`，撤销时整体写回。
Phase 2 要求属性语义可扩展，并明确：

- 一次 `set` 仍是一个 undo 单元；
- 处理器可以修改目标及其子部件；
- 部分修改后抛错必须整体回滚，不能回退到默认处理；
- 失败的 `set` 不得污染 undo/redo 历史。

## 决策

1. **处理器的目标获取**：`AttributeHandler.handles(target: Shape, attribute: string)` 由注册表用目标图形调用，
   处理器通过 `Shape` 的公开访问器与领域方法取数/修改，不依赖 `instanceof` 具体图形。
2. **多处理器组合**：`AttributeHandlerRegistry.resolve()` 过滤命中项，按
   `(priority desc, 注册序 asc)` 排序；`chain` 继续累积，遇到 `exclusive` 截断并停止。
   这样插件可以声明“独占语义”或“与低优先级处理器叠加”。
3. **事务**：`AttributeTransaction(canvas, target)`：
   - `set(shape, patch)` 在**首次**写入前 `captureState()`，随后直接 `shape.applyPatch(patch)`；
   - `commit()` 调用 `canvas.setShapeAttributes(target, {})`，只发一次 `set` 事件（空补丁不改值，仅通知）；
   - `rollback()` 逆序写回所有首次快照并清空，**不发事件**；
   - `undo()` 逆序恢复后调用 `canvas.setShapeAttributes(target, {})`，发一次 `set` 事件。
4. **命令集成**：`SetAttributeCommand` 增加可选 `{ handlers, assignment }`：
   - 有选项且 `resolve()` 非空：在事务中逐个 `apply`；成功 `commit()`；异常 `rollback()` 后 rethrow；
   - `resolve()` 为空：回退 Phase 1 的快照补丁路径；
   - 无选项：保持旧构造签名与旧行为。
5. **失败语义**：`CommandManager.execute()` 先执行后入栈；`SetAttributeCommand.execute()` 在异常路径已回滚，
   因此命令不会进入 undo 栈，redo 栈也保持原状。
6. **语法边界**：本阶段只有 canonical `set <id> <attr> <value>` 走 handler；旧式 `set <id> a=b ...`
   继续走 `AttributePatchParser` 的内核白名单，避免改变 Phase 1 输出。

## 后果

- 一个 `set` 无论修改多少图形/子部件，都只有一个 undo 单元；undo 的事件只在最终恢复时发一次。
- 处理器抛错时目标与所有已修改子部件恢复到执行前，且历史栈无新增项。
- `target` 可以是容器（例如后续 `box`），事务以容器作为事件源；子部件快照仍逐图形记录。
- 代价：事务直接调用 `shape.applyPatch()` 绕过 `Canvas`，因此中途失败不能依赖 Canvas 的原子性；
  这正是 `rollback()` 存在的理由。事务不处理嵌套 `set`，一个命令内应只创建一个事务。

## 备选方案

- **每个处理器自己实现 undo**：组合/传播场景会重复快照，且失败时难以跨处理器回滚，拒绝。
- **对整棵子树做一次深拷贝快照**：实现简单但代价高，且 `Shape.captureState()` 已经提供字段级快照，拒绝。
- **每次写入都发 `set` 事件**：会让一次 `set` 产生多条 CLI 回显，违反“一个 undo 单元/一次回显”的既有行为，拒绝。
- **处理器失败后回退白名单**：会把错误掩盖成部分成功，违反“不得回退默认处理”，拒绝。

## 验证

- `tests/extension/AttributeHandlerRegistry.test.ts`：优先级、`exclusive` 截断、`chain` 累积、重复注册。
- `tests/command/AttributeTransaction.test.ts`：`set` 不发事件、`commit` 一次、`rollback` 静默、`undo` 通知。
- `tests/command/SetAttributeHandler.test.ts`：目标与子部件传播、部分失败回滚、失败不入栈、undo/redo 单单元。
- Phase 1 的 `SetAttributeCommand.test.ts` 保持原断言，验证无 handler 时输出与行为不变。
