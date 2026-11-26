# ADR-0005：配置化插件装配、回滚与目录 Adapter

- 状态：已采纳（Phase 2 里程碑 3）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 2.1–2.3、6 节，`src/plugins/loader/`、`src/plugins/stats/`、`src/plugins/dir/`

## 背景

M2 已提供四个扩展点和内建插件，但组合根仍硬编码 `createBuiltinCommandRegistry()` / `createBuiltinShapeRegistry()`，
没有配置装配、清单校验或失败回滚；`stats`、`dir` 也尚未接入。M3 要在不修改内核、不移动 `final` 的前提下：

1. 支持代码装配（默认启用全部实验插件）与 `plugins.config.json` 装配；
2. 任一插件加载/激活/注册失败时隔离该插件，CLI 仍能启动；
3. 加入只读 `stats` 与无文档依赖的 `dir`，并让 `dir` 通过端口访问文件系统。

## 决策

### 1. 增量装配，内置能力不交给配置

内置 shapes/commands 始终由组合根调用 `activateBuiltinPlugin()` 激活；配置文件**只列可选插件**。
这与规范示例中 `plugins.config.json` 的职责一致，也保证配置为空/禁用全部可选插件时内核仍可用。
内置能力仍走与可选插件相同的 `PluginContext` 注册路径，只是不经过模块解析与 manifest 校验。

### 2. `PluginInstaller` 统一安装与回滚

代码装配与配置装配都调用 `installPlugin()`：

```text
快照四个注册表
  → loadPluginManifest(entryPath)
  → plugin.activate(context, options)
  → 将实际注册名按 category 归一化，与 contributes 做集合比较
      ├─ 成功 → 保留
      └─ 失败 → 按快照注销本次新增项，返回 error，继续下一个插件
```

四个注册表都新增了幂等 `unregister()`。回滚采用“快照差集”而不是插件自报注册项，避免插件少报/错报导致
残留；重复注册由注册表在 `activate()` 内直接抛 `PluginError`，安装器捕获后回滚当前插件并保留先前插件。

### 3. 清单声明与实际注册分离

每个插件包的 `package.json` 声明 `contributes.{shapes,commands,decorators,attributes}`，缺省为空数组。
安装器比较两边的**名称集合**（排序后逐项），不一致即拒绝该插件：

```text
error: plugin manifest mismatch: <name> (declared: shapes=[...]; ...; registered: ...)
```

这样“声明了但没注册”和“注册了但没声明”都能被发现，且加载器不需要知道任何插件名或具体实现。

### 4. 失败隔离与错误文案

| 阶段 | 失败 | 行为 |
| --- | --- | --- |
| 配置解析 | JSON 语法/结构非法 | `error: invalid plugin config`，回退代码默认集合 |
| 模块解析 | 找不到模块 | `error: plugin not found: <module>`，跳过 |
| 模块求值 | 依赖/语法错误 | `error: plugin failed to load: <module> (<reason>)`，跳过 |
| 导出检查 | 无 default 导出 | `error: plugin has no default export: <module>`，跳过 |
| manifest | 缺失/非法 | `error: plugin manifest not found/invalid: ...`，跳过 |
| 激活 | 插件抛错 | `error: plugin failed to activate: <name> (<reason>)`，回滚 |
| 注册 | 名称冲突 | 注册表原文 `error: duplicate registration: <category>/<name>`，回滚当前插件 |
| manifest | 集合不一致 | `error: plugin manifest mismatch: ...`，回滚当前插件 |

所有错误只写一行到 `OutputWriter`，不终止 REPL；配置装配不会因单个坏插件回退整个配置。

### 5. 未知命令先于文档门禁

`CliApp` 先 `findHandler()`，找不到立即 `error: unknown command: <verb>`，再检查 `requiresDocument()`。
因此被禁用的 `stats`/`dir` 在无文档时也返回 `unknown command`，符合 M3 验证条款；已加载的 `stats` 在
无文档时仍返回 `no document. use 'init' or 'read' first`。这是对 ADR-0004 中 Phase 1 顺序的**有意修订**，
只影响“未知命令 + 无文档”这一种组合。

### 6. `dir` 使用端口/适配器，`stats` 直接读领域树

- `DirectoryReader` 是端口，`NodeDirectoryReader` 是生产适配器，测试用内存替身；命令只做排序、格式化和
  错误文案，不 import `fs`。特殊项与符号链接统一归为 `other`，不跟随目标。
- `stats` 只需 `Canvas.getRoot()` 与 `Container.getChildren()`，不新增端口；DFS 与容器计数在纯函数
  `collectDocumentStats()` 中，便于单测。

## 后果

- 新增可选插件只需新增插件包 + 配置条目；加载器不含插件名映射。
- 失败隔离意味着“部分插件可用”是正常状态；help 与分发自动收敛，无需内核分支。
- 回滚依赖注册表幂等 `unregister()`；若未来插件在 `PluginContext` 之外持有全局副作用，安装器无法回滚，
  需插件自行清理。
- `src/plugins/loader/` 属于 assembly，不计入 kernel；内核仍不 import `stats`/`dir`。
- 代价：manifest 的 `contributes` 必须手工维护，新增/删除注册项要同步改 `package.json`，否则启动时报
  mismatch 并禁用该插件；这是有意的“早期失败”取舍。

## 备选方案

- **只做配置、不做回滚**：一个坏插件会留下半注册状态，后续命令行为不可预测，拒绝。
- **每个插件自报注册项用于回滚**：插件少报会残留，错报会误删先前插件，拒绝。
- **把内置插件也放进配置文件**：会让“空配置/禁用全部”破坏内核启动，与“内核仍正常启动”要求冲突，拒绝。
- **`dir` 直接在命令里调用 `fs`**：无法用内存替身覆盖空目录/读取失败，也把 IO 细节耦合进命令，拒绝。

## 验证

- `tests/plugins/loader/PluginManifest.test.ts`、`PluginModuleLoader.test.ts`：manifest 缺失/非法、四类加载失败。
- `tests/plugins/loader/PluginInstaller.test.ts`：manifest mismatch、重复注册、activate 抛错时四类注册回滚。
- `tests/plugins/loader/PluginConfigLoader.test.ts`：非法配置、禁用条目、失败后继续。
- `tests/plugins/stats/StatsCommand.test.ts`：DFS、容器计数、空文档、无 undo、无文档门禁。
- `tests/plugins/dir/DirCommand.test.ts`：排序/隐藏/空目录/读取失败/真实临时目录/文件路径。
- `tests/plugins/ConfiguredAssembly.test.ts`：禁用 `dir` 后 help/分发收敛、代码与配置逐字节一致、非法配置回退。
- 全量 `npm test` 47 套件 / 339 用例通过；`npx tsc --noEmit` 0 报错。
