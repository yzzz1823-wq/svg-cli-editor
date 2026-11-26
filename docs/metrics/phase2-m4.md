# Phase 2 里程碑 4 度量报告

- 基准标签：`final`
- 当前版本：`8765516` + 工作区改动
- 统计范围：.ts / .js / .json / .md 文件；排除 `vscode-svg-ext/`、`node_modules/`、`docs/images/`、`docs/metrics/`、`.baseline/`、`package-lock.json`
- 分类：kernel=`src/`（不含插件与装配适配器）；assembly=`src/index.ts`、`src/cli/CommandFactory.ts`、`src/parser/DefaultSvgElementFactory.ts`、`src/plugins/loader/`、`plugins.config.json`；plugin=`src/plugins/`（其余）；其余按目录归类。
- 圈复杂度：以函数为单位，从 1 开始累计 if/for/for-in/for-of/while/do/case/catch/?:/&&/||/??，不把嵌套函数计入外层。

## 文件清单变化

- 新增：112 个
- 删除：0 个
- 修改：14 个

### 新增文件

- `doc/adr/0001-extension-registry-boundaries.md`
- `doc/adr/0002-attribute-handler-transaction.md`
- `doc/adr/0003-tree-decorator-ordering.md`
- `doc/adr/0004-command-dispatch-and-help.md`
- `doc/adr/0005-plugin-assembly-and-directory-adapter.md`
- `doc/adr/0006-box-composite-plugin.md`
- `plugins.config.json`
- `scripts/metrics.ts`
- `src/command/AttributePatchParser.ts`
- `src/command/CanvasInfoCommand.ts`
- `src/command/ExitCommand.ts`
- `src/command/HelpCommand.ts`
- `src/command/RedoCommand.ts`
- `src/command/TreeCommand.ts`
- `src/command/UndoCommand.ts`
- `src/errors/PluginError.ts`
- `src/extension/AttributeAssignment.ts`
- `src/extension/AttributeComposition.ts`
- `src/extension/AttributeHandler.ts`
- `src/extension/AttributeHandlerRegistry.ts`
- `src/extension/AttributeTransaction.ts`
- `src/extension/CommandContext.ts`
- `src/extension/CommandHandler.ts`
- `src/extension/CommandInvocation.ts`
- `src/extension/CommandRegistry.ts`
- `src/extension/CommandRequest.ts`
- `src/extension/CommandResolver.ts`
- `src/extension/Plugin.ts`
- `src/extension/PluginContext.ts`
- `src/extension/ShapeAttributeRequest.ts`
- `src/extension/ShapePositionalRequest.ts`
- `src/extension/ShapeProvider.ts`
- `src/extension/ShapeReadRequest.ts`
- `src/extension/ShapeRegistry.ts`
- `src/extension/TreeDecorator.ts`
- `src/extension/TreeDecoratorRegistry.ts`
- `src/io/EchoSilencer.ts`
- `src/plugins/box/Box.ts`
- `src/plugins/box/BoxAttributeHandler.ts`
- `src/plugins/box/BoxPlugin.ts`
- `src/plugins/box/BoxShapeProvider.ts`
- `src/plugins/box/BoxTreeDecorator.ts`
- `src/plugins/box/index.ts`
- `src/plugins/box/package.json`
- `src/plugins/builtin/BuiltinCommandPlugin.ts`
- `src/plugins/builtin/BuiltinShapePlugin.ts`
- `src/plugins/builtin/commands/AddCommandHandler.ts`
- `src/plugins/builtin/commands/AddToContainerCommandHandler.ts`
- `src/plugins/builtin/commands/BackCommandHandler.ts`
- `src/plugins/builtin/commands/BaseCommandHandler.ts`
- `src/plugins/builtin/commands/CanvasCommandHandler.ts`
- `src/plugins/builtin/commands/CreateCommandHandler.ts`
- `src/plugins/builtin/commands/DeleteCommandHandler.ts`
- `src/plugins/builtin/commands/ExitCommandHandler.ts`
- `src/plugins/builtin/commands/FrontCommandHandler.ts`
- `src/plugins/builtin/commands/GroupCommandHandler.ts`
- `src/plugins/builtin/commands/HelpCommandHandler.ts`
- `src/plugins/builtin/commands/InitCommandHandler.ts`
- `src/plugins/builtin/commands/MoveCommandHandler.ts`
- `src/plugins/builtin/commands/ReadCommandHandler.ts`
- `src/plugins/builtin/commands/SaveCommandHandler.ts`
- `src/plugins/builtin/commands/ScaleCommandHandler.ts`
- `src/plugins/builtin/commands/SetCommandHandler.ts`
- `src/plugins/builtin/commands/ShowCommandHandler.ts`
- `src/plugins/builtin/commands/TreeCommandHandler.ts`
- `src/plugins/builtin/commands/UndoRedoCommandHandler.ts`
- `src/plugins/builtin/commands/UngroupCommandHandler.ts`
- `src/plugins/builtin/index.ts`
- `src/plugins/builtin/package.json`
- `src/plugins/builtin/shapes/BaseShapeProvider.ts`
- `src/plugins/builtin/shapes/CircleShapeProvider.ts`
- `src/plugins/builtin/shapes/EllipseShapeProvider.ts`
- `src/plugins/builtin/shapes/GroupShapeProvider.ts`
- `src/plugins/builtin/shapes/LineShapeProvider.ts`
- `src/plugins/builtin/shapes/RectShapeProvider.ts`
- `src/plugins/builtin/shapes/TextShapeProvider.ts`
- `src/plugins/dir/DirCommand.ts`
- `src/plugins/dir/DirCommandHandler.ts`
- `src/plugins/dir/DirectoryReader.ts`
- `src/plugins/dir/NodeDirectoryReader.ts`
- `src/plugins/dir/index.ts`
- `src/plugins/dir/package.json`
- `src/plugins/loader/DefaultPlugins.ts`
- `src/plugins/loader/PluginConfigLoader.ts`
- `src/plugins/loader/PluginInstaller.ts`
- `src/plugins/loader/PluginManifest.ts`
- `src/plugins/loader/PluginModuleLoader.ts`
- `src/plugins/stats/StatsCommand.ts`
- `src/plugins/stats/StatsCommandHandler.ts`
- `src/plugins/stats/index.ts`
- `src/plugins/stats/package.json`
- `tests/cli/CliGolden.test.ts`
- `tests/command/AttributeTransaction.test.ts`
- `tests/command/SetAttributeHandler.test.ts`
- `tests/extension/AttributeHandlerRegistry.test.ts`
- `tests/extension/CommandRegistry.test.ts`
- `tests/extension/ShapeRegistry.test.ts`
- `tests/extension/TreeDecoratorRegistry.test.ts`
- `tests/fixtures/cli-golden.json`
- `tests/plugins/ConfiguredAssembly.test.ts`
- `tests/plugins/DisabledExtensions.test.ts`
- `tests/plugins/box/BoxAttributeHandler.test.ts`
- `tests/plugins/box/BoxPlugin.test.ts`
- `tests/plugins/box/BoxReadRoundTrip.test.ts`
- `tests/plugins/box/BoxShapeProvider.test.ts`
- `tests/plugins/box/BoxTreeDecorator.test.ts`
- `tests/plugins/dir/DirCommand.test.ts`
- `tests/plugins/loader/PluginConfigLoader.test.ts`
- `tests/plugins/loader/PluginInstaller.test.ts`
- `tests/plugins/loader/PluginManifest.test.ts`
- `tests/plugins/loader/PluginModuleLoader.test.ts`
- `tests/plugins/stats/StatsCommand.test.ts`

### 删除文件

（无）

### 修改文件

- `doc/README.md`
- `package.json`
- `src/cli/CliApp.ts`
- `src/cli/CommandFactory.ts`
- `src/cli/ParsedInvocation.ts`
- `src/command/SetAttributeCommand.ts`
- `src/index.ts`
- `src/parser/DefaultSvgElementFactory.ts`
- `src/parser/SvgElementFactory.ts`
- `src/parser/SvgParser.ts`
- `src/visitor/TreeRenderVisitor.ts`
- `tests/cli/CliApp.test.ts`
- `tests/cli/CommandFactory.test.ts`
- `tests/helpers/CliHarness.ts`

## 行数变化（按类别）

| 类别 | 文件数 | 总行数 | 非空行 | 函数数 | 总复杂度 | 单函数最高 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| kernel | 88 | 3831 | 3400 | 331 | 641 | 25 |
| assembly | 9 | 931 | 845 | 64 | 172 | 15 |
| plugin | 49 | 2204 | 1977 | 202 | 330 | 12 |
| tests | 64 | 5859 | 4828 | 732 | 762 | 5 |
| scripts | 1 | 495 | 461 | 49 | 125 | 16 |
| docs | 7 | 1245 | 972 | 0 | 0 | 0 |
| other | 5 | 632 | 491 | 0 | 0 | 0 |

### 与 final 对比

| 类别 | final 文件数 | 当前文件数 | final 行数 | 当前行数 | 行数变化 |
| --- | ---: | ---: | ---: | ---: | ---: |
| kernel | 59 | 88 | 3004 | 3831 | +827 |
| assembly | 3 | 9 | 703 | 931 | +228 |
| plugin | 0 | 49 | 0 | 2204 | +2204 |
| tests | 43 | 64 | 3595 | 5859 | +2264 |
| scripts | 0 | 1 | 0 | 495 | +495 |
| docs | 1 | 7 | 357 | 1245 | +888 |
| other | 5 | 5 | 631 | 632 | +1 |

## 圈复杂度变化

| 版本 | 函数数 | 总复杂度 | 平均复杂度 | 最高复杂度 |
| --- | ---: | ---: | ---: | ---: |
| final | 790 | 1179 | 1.49 | 31 |
| 当前 | 1378 | 2030 | 1.47 | 25 |

### 复杂度变化最大的文件

| 文件 | final 总复杂度 | 当前总复杂度 | 变化 |
| --- | ---: | ---: | ---: |
| src/cli/CommandFactory.ts | 162 | 12 | -150 |
| scripts/metrics.ts | 0 | 125 | +125 |
| src/command/AttributePatchParser.ts | 0 | 49 | +49 |
| src/plugins/loader/PluginModuleLoader.ts | 0 | 41 | +41 |
| tests/plugins/loader/PluginInstaller.test.ts | 0 | 40 | +40 |
| src/extension/ShapeRegistry.ts | 0 | 32 | +32 |
| src/plugins/loader/PluginManifest.ts | 0 | 31 | +31 |
| src/plugins/box/BoxAttributeHandler.ts | 0 | 28 | +28 |
| src/plugins/builtin/shapes/BaseShapeProvider.ts | 0 | 28 | +28 |
| src/plugins/loader/PluginInstaller.ts | 0 | 28 | +28 |
| src/plugins/loader/PluginConfigLoader.ts | 0 | 27 | +27 |
| src/plugins/builtin/commands/BaseCommandHandler.ts | 0 | 25 | +25 |

### 当前复杂度最高的函数

| 位置 | 函数 | 复杂度 |
| --- | --- | ---: |
| src/command/AttributePatchParser.ts:61 | entry | 25 |
| src/command/AttributePatchParser.ts:6 | positional | 19 |
| src/core/Canvas.ts:140 | groupShapes | 17 |
| scripts/metrics.ts:204 | walk | 16 |
| src/parser/XmlTokenizer.ts:94 | readTag | 15 |
| src/plugins/loader/PluginManifest.ts:63 | loadPluginManifest | 15 |
| src/plugins/loader/PluginModuleLoader.ts:46 | resolveRelativeDirectory | 15 |
| scripts/metrics.ts:174 | functionName | 13 |
| src/parser/XmlTokenizer.ts:32 | scan | 13 |
| src/cli/ConsoleEchoObserver.ts:16 | update | 12 |
| src/plugins/box/BoxAttributeHandler.ts:47 | apply | 12 |
| src/plugins/builtin/shapes/BaseShapeProvider.ts:57 | parsePairs | 11 |
| src/plugins/loader/PluginModuleLoader.ts:88 | loadPluginModule | 11 |
| src/cli/CliParser.ts:20 | tokenize | 10 |
| src/index.ts:30 | parseConfigArgument | 10 |

## 结论

- 六种内建图形与 Phase 1 命令仍由内置插件装配；M4 新增 `src/plugins/box/`（Box、shape provider、tree decorator、attribute handler 与独立 manifest），只通过三个扩展点接入，未修改内核与 `TreeRenderVisitor`。
- box 以 `data-kind="box"` 作为读回标记，provider 优先级高于内建 `g`，`finalizeRead` 原子校验必要子部件；禁用插件时由内建 `Group` 降级读回并保留标记。
- 属性联动在 `AttributeTransaction` 内更新背景矩形与居中文本，一次 `set` 一个事件、一个 undo 单元；非法尺寸中途回滚，不产生事件也不入栈。
- `tests/` 新增 5 个 box 套件，覆盖创建/树标记/属性联动/事务回滚/保存读回/禁用降级，并扩展代码与配置装配一致性。
- 本报告由 `npm run metrics`（`scripts/metrics.ts`）自动生成。
