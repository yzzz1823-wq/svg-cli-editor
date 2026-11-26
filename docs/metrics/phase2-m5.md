# Phase 2 里程碑 5 度量报告

- 基准标签：`final`
- 当前版本：`6585e77` + 工作区改动
- 统计范围：.ts / .js / .json / .md 文件；排除 `vscode-svg-ext/`、`node_modules/`、`docs/images/`、`docs/metrics/`、`.baseline/`、`package-lock.json`
- 分类：kernel=`src/`（不含插件与装配适配器）；assembly=`src/index.ts`、`src/cli/CommandFactory.ts`、`src/parser/DefaultSvgElementFactory.ts`、`src/plugins/loader/`、`plugins.config.json`；plugin=`src/plugins/`（其余）；其余按目录归类。
- 圈复杂度：以函数为单位，从 1 开始累计 if/for/for-in/for-of/while/do/case/catch/?:/&&/||/??，不把嵌套函数计入外层。

## 文件清单变化

- 新增：119 个
- 删除：0 个
- 修改：14 个

### 新增文件

- `doc/adr/0001-extension-registry-boundaries.md`
- `doc/adr/0002-attribute-handler-transaction.md`
- `doc/adr/0003-tree-decorator-ordering.md`
- `doc/adr/0004-command-dispatch-and-help.md`
- `doc/adr/0005-plugin-assembly-and-directory-adapter.md`
- `doc/adr/0006-box-composite-plugin.md`
- `doc/adr/0007-modified-star-dirty-semantics.md`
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
- `src/extension/PluginHost.ts`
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
- `src/plugins/modified-star/ModifiedStarPlugin.ts`
- `src/plugins/modified-star/ModifiedStarTreeDecorator.ts`
- `src/plugins/modified-star/index.ts`
- `src/plugins/modified-star/package.json`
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
- `tests/plugins/modified-star/ModifiedStarTreeDecorator.test.ts`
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
| kernel | 89 | 3873 | 3437 | 334 | 646 | 25 |
| assembly | 9 | 941 | 855 | 64 | 172 | 15 |
| plugin | 53 | 2401 | 2159 | 218 | 373 | 12 |
| tests | 65 | 6079 | 5016 | 746 | 777 | 6 |
| scripts | 1 | 496 | 462 | 49 | 125 | 16 |
| docs | 8 | 1713 | 1345 | 0 | 0 | 0 |
| other | 5 | 632 | 491 | 0 | 0 | 0 |

### 与 final 对比

| 类别 | final 文件数 | 当前文件数 | final 行数 | 当前行数 | 行数变化 |
| --- | ---: | ---: | ---: | ---: | ---: |
| kernel | 59 | 89 | 3004 | 3873 | +869 |
| assembly | 3 | 9 | 703 | 941 | +238 |
| plugin | 0 | 53 | 0 | 2401 | +2401 |
| tests | 43 | 65 | 3595 | 6079 | +2484 |
| scripts | 0 | 1 | 0 | 496 | +496 |
| docs | 1 | 8 | 357 | 1713 | +1356 |
| other | 5 | 5 | 631 | 632 | +1 |

## 圈复杂度变化

| 版本 | 函数数 | 总复杂度 | 平均复杂度 | 最高复杂度 |
| --- | ---: | ---: | ---: | ---: |
| final | 790 | 1179 | 1.49 | 31 |
| 当前 | 1411 | 2093 | 1.48 | 25 |

### 复杂度变化最大的文件

| 文件 | final 总复杂度 | 当前总复杂度 | 变化 |
| --- | ---: | ---: | ---: |
| src/cli/CommandFactory.ts | 162 | 12 | -150 |
| scripts/metrics.ts | 0 | 125 | +125 |
| src/command/AttributePatchParser.ts | 0 | 49 | +49 |
| src/plugins/loader/PluginModuleLoader.ts | 0 | 41 | +41 |
| tests/plugins/loader/PluginInstaller.test.ts | 0 | 40 | +40 |
| src/plugins/modified-star/ModifiedStarTreeDecorator.ts | 0 | 39 | +39 |
| src/extension/ShapeRegistry.ts | 0 | 32 | +32 |
| src/plugins/loader/PluginManifest.ts | 0 | 31 | +31 |
| src/plugins/box/BoxAttributeHandler.ts | 0 | 28 | +28 |
| src/plugins/builtin/shapes/BaseShapeProvider.ts | 0 | 28 | +28 |
| src/plugins/loader/PluginInstaller.ts | 0 | 28 | +28 |
| src/plugins/loader/PluginConfigLoader.ts | 0 | 27 | +27 |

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
| src/index.ts:31 | parseConfigArgument | 10 |

## 结论

- 六种内建图形与 Phase 1 命令仍由内置插件装配；M3 的 loader 与 stats/dir、M4 的 `src/plugins/box/`、M5 的 `src/plugins/modified-star/` 都只通过扩展点接入，`TreeRenderVisitor` 未因新增标签改动。
- M5 新增 `src/extension/PluginHost.ts`（`SaveEventSource`/`SaveEventBus`/`PluginHost`）与可选 `PluginContext.host`；组合根先建 Canvas 与保存总线，再激活插件，只有 `writeFileSync` 成功后才发布保存事件。因此 kernel 侧的 `src/extension/` 行数有增量，但领域模型与渲染器仍为零 diff。
- `modified-star` 用内容签名对比保存基线：签名含 tag、几何/样式、排序属性、父名、兄弟序号与容器子节点名；保存、构造、换文档时捕获基线，后代变脏时所有祖先标脏，undo 回到保存点即清除，无需命令层广播编辑事件。
- 与 `[box]` 装饰器按注册顺序共存为 `[box] *`，两插件互不 import；根表头 `svg WxH` 没有装饰点，规范中的根星号仅示意格式。
- `tests/` 新增 `modified-star` 套件（10 例），覆盖创建/保存清除/再次编辑/undo 回保存点、祖先传播、子节点增删、resize、read 重置、共存与无宿主降级；当前 53 套件 / 375 例全绿。
- 本报告由 `npm run metrics`（`scripts/metrics.ts`）自动生成。
