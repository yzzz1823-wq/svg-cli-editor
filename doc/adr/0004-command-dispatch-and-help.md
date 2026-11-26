# ADR-0004：命令分发、help 聚合与 Phase 1 兼容

- 状态：已采纳（Phase 2 里程碑 2）；命令分发顺序已由 ADR-0005 第 5 节修订
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 1、2 节、`src/extension/CommandRegistry.ts`、`src/cli/CliApp.ts`

## 背景

Phase 1 的 `CliApp.executeLine()` 用 `switch (verb)` 处理 `help`/`exit`/`tree`/`undo`/`redo`/`show`/无参 `canvas`，
其余交给 `CommandFactory`；`help` 是 `CliApp` 内硬编码的 19 行字符串。Phase 2 要求命令注册表负责注册、分发
与 `help` 聚合，同时保持 CLI 输出逐字节不变。

## 决策

1. `CommandHandler` 提供 `getName()`、`getAliases()`、`getHelp()`、`requiresDocument()` 与
   `create(invocation, context): CommandRequest`。`CommandRequest` 明确两种执行方式：
   - `managed`：编辑命令，交给 `CommandManager.execute()`，进入 undo 栈；
   - `direct`：显示/控制命令，直接 `execute()`，不入栈；
   - `endsSession`：`exit`/`quit` 执行后结束 REPL。
2. `CliApp` 只依赖 `CommandResolver`：`findHandler(verb)` → 文档门禁 → `createRequest()`。
   M2 为保持 Phase 1 的错误顺序，`findHandler` 返回 `null` 时先判文档：无文档 →
   `error: no document. use 'init' or 'read' first`，有文档 → 中文未知命令。
   **M3 已修订**：先报 `error: unknown command: <verb>`，再执行文档门禁，以支持被禁用插件的可验证行为
   （见 ADR-0005 第 5 节）；已注册命令的文档门禁不变。
3. `help` 由 `CommandRegistry.getHelpLines()` 按**注册顺序**聚合；`BuiltinCommandPlugin` 按 Phase 1 的
   19 行顺序注册。`add` 作为隐藏兼容命令注册但 `getHelp()` 返回空，因此不出现在 help。
4. 别名：`delete`/`remove`、`move`/`translate`、`exit`/`quit`；`undo` handler 同时承载 `redo`，
   按 invocation 选择具体命令，help 仍只有一行 `undo | redo`。
5. `CommandInvocation` 定义在 `src/extension/`；`src/cli/ParsedInvocation.ts` 保留类型别名，
   避免命令扩展点反向依赖 `CliApp`/`CliParser`。
6. `CommandFactory` 保留旧 `create(invocation): Command` 与依赖对象，供 Phase 1 测试与 `CliHarness` 使用；
   新增 `findHandler`/`createRequest` 作为 `CommandResolver` 适配器。

## 后果

- 新增命令只需新增 handler 并注册；`help` 与分发自动一致，不再需要改 `CliApp`。
- help 顺序由组合根注册顺序决定，文本仍由各 handler 提供；`HelpExact`/golden 测试锁定 19 行。
- `managed` 与 `direct` 的区分留在 handler 元数据里，避免 `CliApp` 认识具体命令名。
- 本阶段没有新增用户可见命令；M3 已通过同一注册路径接入 `stats`/`dir`，它们出现在 help 中并可单独禁用。
- 代价：`CommandContext` 暴露了一组宿主服务（canvas/manager/输出/reader/writer 等），比最小接口宽；
  这是命令 handler 创建具体命令所需的上下文，后续可通过更窄的工厂接口收敛。

## 备选方案

- **保留 `CliApp` 的 `switch`，只把 `CommandFactory` 改成注册表**：`help` 仍硬编码，且 `tree`/`undo`/`exit`
  仍无法由插件接管，拒绝。
- **help 由每个命令类自动生成**：会把用户文案绑到实现细节，且难以保持 19 行顺序，拒绝。
- **本阶段同时实现配置加载器**：加载器的失败路径与清单校验需要独立里程碑；先以显式注册验证扩展点，
  M3 已按 ADR-0005 补齐。

## 验证

- `tests/extension/CommandRegistry.test.ts`：canonical/alias、重复注册、help 顺序、20 个 handler、19 行 help。
- `tests/cli/CliApp.test.ts` 与 `tests/cli/CliGolden.test.ts`：未知命令、文档门禁、`help`/`tree`/undo/redo/exit 输出。
- Phase 1 的 32 套件 / 264 用例全部通过；M3 后全量为 47 套件 / 339 用例，`npx tsc --noEmit` 0 报错。
