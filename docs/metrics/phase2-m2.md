# Phase 2 里程碑 2 度量报告

- 基准标签：`final`
- 当前版本：`f8bd40b` + 工作区改动
- 统计范围：.ts / .js / .json / .md 文件；排除 `vscode-svg-ext/`、`node_modules/`、`docs/images/`、`docs/metrics/`、`.baseline/`、`package-lock.json`
- 分类：kernel=`src/`（不含插件与装配适配器）；assembly=`src/index.ts`、`src/cli/CommandFactory.ts`、`src/parser/DefaultSvgElementFactory.ts`；plugin=`src/plugins/`；其余按目录归类。
- 圈复杂度：以函数为单位，从 1 开始累计 if/for/for-in/for-of/while/do/case/catch/?:/&&/||/??，不把嵌套函数计入外层。

## 文件清单变化

- 新增：73 个
- 删除：0 个
- 修改：13 个

### 新增文件

- `doc/adr/0001-extension-registry-boundaries.md`
- `doc/adr/0002-attribute-handler-transaction.md`
- `doc/adr/0003-tree-decorator-ordering.md`
- `doc/adr/0004-command-dispatch-and-help.md`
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
- `src/plugins/builtin/shapes/BaseShapeProvider.ts`
- `src/plugins/builtin/shapes/CircleShapeProvider.ts`
- `src/plugins/builtin/shapes/EllipseShapeProvider.ts`
- `src/plugins/builtin/shapes/GroupShapeProvider.ts`
- `src/plugins/builtin/shapes/LineShapeProvider.ts`
- `src/plugins/builtin/shapes/RectShapeProvider.ts`
- `src/plugins/builtin/shapes/TextShapeProvider.ts`
- `tests/cli/CliGolden.test.ts`
- `tests/command/AttributeTransaction.test.ts`
- `tests/command/SetAttributeHandler.test.ts`
- `tests/extension/AttributeHandlerRegistry.test.ts`
- `tests/extension/CommandRegistry.test.ts`
- `tests/extension/ShapeRegistry.test.ts`
- `tests/extension/TreeDecoratorRegistry.test.ts`
- `tests/fixtures/cli-golden.json`
- `tests/plugins/DisabledExtensions.test.ts`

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
- `tests/helpers/CliHarness.ts`

## 行数变化（按类别）

| 类别 | 文件数 | 总行数 | 非空行 | 函数数 | 总复杂度 | 单函数最高 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| kernel | 88 | 3771 | 3346 | 326 | 627 | 25 |
| assembly | 3 | 224 | 203 | 14 | 23 | 8 |
| plugin | 30 | 1339 | 1203 | 125 | 197 | 11 |
| tests | 52 | 4353 | 3532 | 583 | 599 | 3 |
| scripts | 1 | 491 | 457 | 48 | 123 | 16 |
| docs | 5 | 708 | 553 | 0 | 0 | 0 |
| other | 5 | 632 | 491 | 0 | 0 | 0 |

### 与 final 对比

| 类别 | final 文件数 | 当前文件数 | final 行数 | 当前行数 | 行数变化 |
| --- | ---: | ---: | ---: | ---: | ---: |
| kernel | 59 | 88 | 3004 | 3771 | +767 |
| assembly | 3 | 3 | 703 | 224 | -479 |
| plugin | 0 | 30 | 0 | 1339 | +1339 |
| tests | 43 | 52 | 3595 | 4353 | +758 |
| scripts | 0 | 1 | 0 | 491 | +491 |
| docs | 1 | 5 | 357 | 708 | +351 |
| other | 5 | 5 | 631 | 632 | +1 |

## 圈复杂度变化

| 版本 | 函数数 | 总复杂度 | 平均复杂度 | 最高复杂度 |
| --- | ---: | ---: | ---: | ---: |
| final | 790 | 1179 | 1.49 | 31 |
| 当前 | 1096 | 1569 | 1.43 | 25 |

### 复杂度变化最大的文件

| 文件 | final 总复杂度 | 当前总复杂度 | 变化 |
| --- | ---: | ---: | ---: |
| src/cli/CommandFactory.ts | 162 | 12 | -150 |
| scripts/metrics.ts | 0 | 123 | +123 |
| src/command/AttributePatchParser.ts | 0 | 49 | +49 |
| src/plugins/builtin/shapes/BaseShapeProvider.ts | 0 | 28 | +28 |
| src/extension/ShapeRegistry.ts | 0 | 26 | +26 |
| src/plugins/builtin/commands/BaseCommandHandler.ts | 0 | 25 | +25 |
| tests/command/SetAttributeHandler.test.ts | 0 | 22 | +22 |
| src/cli/CliApp.ts | 37 | 19 | -18 |
| tests/extension/ShapeRegistry.test.ts | 0 | 18 | +18 |
| tests/extension/TreeDecoratorRegistry.test.ts | 0 | 15 | +15 |
| src/plugins/builtin/commands/CreateCommandHandler.ts | 0 | 12 | +12 |
| tests/extension/CommandRegistry.test.ts | 0 | 12 | +12 |

### 当前复杂度最高的函数

| 位置 | 函数 | 复杂度 |
| --- | --- | ---: |
| src/command/AttributePatchParser.ts:61 | entry | 25 |
| src/command/AttributePatchParser.ts:6 | positional | 19 |
| src/core/Canvas.ts:140 | groupShapes | 17 |
| scripts/metrics.ts:202 | walk | 16 |
| src/parser/XmlTokenizer.ts:94 | readTag | 15 |
| scripts/metrics.ts:172 | functionName | 13 |
| src/parser/XmlTokenizer.ts:32 | scan | 13 |
| src/cli/ConsoleEchoObserver.ts:16 | update | 12 |
| src/plugins/builtin/shapes/BaseShapeProvider.ts:57 | parsePairs | 11 |
| src/cli/CliApp.ts:53 | executeLine | 10 |
| src/cli/CliParser.ts:20 | tokenize | 10 |
| src/plugins/builtin/commands/CreateCommandHandler.ts:23 | create | 10 |
| src/parser/XmlTokenizer.ts:178 | (arrow) | 9 |
| scripts/metrics.ts:79 | classify | 8 |
| scripts/metrics.ts:159 | isFunctionWithBody | 8 |

## 结论

- 六种内建图形与 Phase 1 命令已从内核 `switch` 迁移到 `src/plugins/builtin/` 的默认注册机制；内核只依赖 `src/extension/` 接口。
- `tests/` 下新增扩展点、注册/禁用、属性事务回滚和 CLI 黄金 transcript 测试。
- 本报告由 `npm run metrics`（`scripts/metrics.ts`）自动生成。
