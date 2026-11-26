# vscode-svg-ext

Lab1 Phase 2 第一部分的 VSCode 扩展子项目（A.1 文件标记 + A.2 SVG 大纲 + A.3 技术说明）。

> 本目录与仓库根目录的 Phase 1 CLI **完全隔离**：仅新增本子项目文件，不修改 `src/`、`tests/`、根 `package.json`、根 `tsconfig.json`、`doc/README.md`。

## 1. 功能

### A.1 SVG 文件标记

- 资源管理器和编辑器标签页中，所有 `.svg` 文件右侧显示 `[]` 徽标（`FileDecoration.badge = "[]"`）。
- 不修改文件名，不修改文件内容；非 `.svg` 文件、文件夹不显示。
- 通过 `contributes.configuration` 提供开关 `svgExt.fileBadge.enabled`（默认 `true`），修改后立即生效。

### A.2 SVG 大纲

- 用 `{ pattern: '**/*.svg' }` 注册 `DocumentSymbolProvider`，`.svg` 保持 VSCode 默认的 XML 语言模式。
- 原生 Outline 面板展示元素嵌套层级，例如 `svg → g#flow → rect#start`。
- 命名：有 `id` 时显示 `标签名#id`，无 `id` 时只显示 `标签名`；符号类型统一为 `vscode.SymbolKind.Object`。
- 定位：`range` 覆盖整个元素（起始标签的 `<` 到结束标签的 `>`），`selectionRange` 覆盖起始标签（自闭合元素两者相同）。点击大纲节点会跳转到源码并高亮起始标签，面包屑同步显示 `svg › g#flow › rect#start`。
- 实时刷新：provider 无缓存，每次打开/编辑文档都由 VSCode 重新回调。
- 容错：空文档、纯文本、注释、残缺/错配/未闭合的 XML 一律返回 `[]`，不会向宿主抛出异常。

## 2. 目录结构

```text
vscode-svg-ext/
├── package.json          # manifest：main / activationEvents / contributes / scripts
├── tsconfig.json         # 共享 TS 配置（含 src 与 tests）
├── tsconfig.build.json   # 仅编译 src 到 dist
├── jest.config.js        # ts-jest；*Test.ts；moduleNameMapper 用 fake vscode
├── fixtures/
│   ├── example.svg       # 嵌套 g、无 id 的 text、自闭合图元
│   ├── broken.svg        # 未闭合的残缺 SVG（容错演示）
│   └── plain.txt         # 非 SVG 反例
├── src/
│   ├── extension.ts      # 组合根：activate 注册两个 provider
│   ├── outline/          # 纯逻辑层：扫描、建树、Range 计算（不 import vscode）
│   ├── path/             # SVG 文件判定规则
│   ├── settings/         # 配置读取
│   └── providers/        # 适配层：纯逻辑 → VSCode API（唯一 import vscode 的地方）
├── tests/                # 单元测试 + vscode 模块替身
└── .vscode/              # F5 启动配置与编译任务
```

## 3. 安装、编译与测试

```powershell
cd vscode-svg-ext
npm install
npm run compile     # tsc -p tsconfig.build.json，产物在 dist/
npm run typecheck   # tsc -p tsconfig.json --noEmit
npm test            # jest --runInBand
```

> 若所在环境的默认 npm 缓存不可写，可先设置 `$env:npm_config_cache = Join-Path $env:TEMP 'dsh-npm-cache-vscode-svg-ext'` 再安装。

## 4. 用 F5 启动扩展宿主并验证

前置：Node ≥ 18、VSCode ≥ 1.85（本机验证版本 1.148.0）。

1. `cd vscode-svg-ext`，执行 `npm install`、`npm run compile`。
2. **用 VSCode 打开 `vscode-svg-ext` 文件夹本身**（不是仓库根目录，否则 `.vscode/launch.json` 与 `${workspaceFolder}` 不指向本扩展）。
3. 按 `F5`，选择 **Run Extension**。此时会先跑 `npm: compile`，再启动一个 Extension Development Host 窗口，并把 `fixtures/` 作为工作区打开。
4. 验证 A.1：
   - Explorer 中 `example.svg`、`broken.svg` 右侧出现 `[]`；`plain.txt` 没有；`fixtures` 文件夹没有；文件名本身未改变。
   - 打开 `example.svg` 后，编辑器标签页标题右侧同样出现 `[]`。
5. 验证 A.2：
   - 在开发宿主窗口打开 `fixtures/example.svg`（若被识别为 XML 也没问题，选择器按 glob 命中）。
   - 原生 Outline 面板显示：`svg` → `g#flow` → `rect#start`、`text`、`line#arrow1`；以及 `g#decisions` → `rect`。
   - 点击 `rect#start`：光标跳到第 3 行（文件行号 3），起始标签被选中，面包屑显示 `svg › g#flow › rect#start`。
6. 验证即时更新：在 `g#flow` 中插入一行 `<circle id="c1" cx="60" cy="140" r="20" />` 并保存，大纲立即出现 `circle#c1`；删除 `</g>`，大纲变为空且不弹出错误；恢复后大纲自动回来。
7. 验证容错：打开 `fixtures/broken.svg`，大纲为空、扩展不崩溃；打开 `fixtures/plain.txt`，不会出现 SVG 符号。
8. 验证开关：设置中搜索 `svgExt.fileBadge.enabled`，关闭后 `[]` 消失，重新开启后恢复。
9. 调试：在 `dist/**/*.js` 上打断点（已生成 sourcemap，会映射回 `src/*.ts`）；或运行 `npm run watch` 后执行 **Developer: Reload Window**。
10. 截图建议保存到仓库根 `docs/images/`（如 `vscode-svg-badge.png`、`vscode-svg-outline.png`），作为 A.3 的验收证据。

## 5. 行为约定与已知限制

- 只处理本地 `file` 方案；`untitled:`、远程方案等不显示标记（本实验只要求本地文件）。
- 目录判定为同步的路径后缀规则（以 `/` 结尾视为目录），不做 `fs.stat`。因此一个名字真的叫 `x.svg` 的**文件夹**会被误判为文件——这是已知的极端边界，本实验不处理。
- `.svg` 不注册为独立语言，继续使用 VSCode 内置 XML 语言模式；大纲靠 glob 选择器命中。
- 解析器优先保证“绝不崩溃、位置准确”，因此对属性只做引号/`=` 等骨架校验，不做 SVG 数值与样式合法性校验（那是 Phase 1 CLI 的职责）。

## 6. A.3 技术要点（可直接写入实验文档）

### 6.1 VSCode 与插件的职责分工，以及注册/回调过程

**VSCode（宿主/平台）负责**窗口与进程生命周期、工作台 UI（资源管理器、编辑器标签页、Outline、面包屑）、文档模型与编辑事件、文件系统抽象、命令与快捷键，以及**扩展点（API 接口）的定义**。它不知道任何插件的内部类型。

**插件（运行在 extension host 中）负责**业务规则：哪些 URI 要显示徽标、SVG 文本如何变成元素树。插件不创建/不持有 UI 对象。

**注册过程**：`package.json` 的 `main` 指向入口文件，`activationEvents` 决定何时加载扩展；宿主调用 `activate(context)` 后，插件调用 `languages.registerDocumentSymbolProvider({ pattern: '**/*.svg' }, provider)`、`window.registerFileDecorationProvider(provider)`，宿主登记这些 provider 并把返回的 `Disposable` 交给插件放入 `context.subscriptions`。扩展停用或宿主关闭时统一 `dispose`。

**回调过程（控制反转）**：宿主是调用方，插件是被调用方——
- 打开/切换/编辑文档时，宿主调用 `provideDocumentSymbols(document, token)`，插件返回 `DocumentSymbol[]`，宿主负责渲染 Outline 与面包屑；
- 宿主渲染资源管理器/标签页时调用 `provideFileDecoration(uri)`，插件返回 `FileDecoration` 或 `undefined`，宿主负责绘制徽标；
- 插件需要让宿主重算时，触发 `onDidChangeFileDecorations` 事件（本扩展在配置变化时调用 `refresh()`），而不是直接操作 UI；
- `CancellationToken` 让宿主可以取消过期的请求。

这是典型的**依赖倒置**：插件依赖宿主定义的接口（`DocumentSymbolProvider`、`FileDecorationProvider`），宿主只依赖接口，不依赖插件的具体类；插件内部模型（`SvgOutlineNode`、`SourceRange`）通过适配层转换后才交给宿主。

### 6.2 FileDecorationProvider 与经典 Decorator、Adapter 的对应与差异

**与装饰器（Decorator）模式的关系**：意图相同——在不修改原对象（文件）的前提下，给“视图”附加额外展示信息；差异在结构——
- GoF Decorator 是结构型模式：用一个**同接口的包装对象**持有被装饰对象，在委托调用前后增强行为，可以链式叠加；
- `FileDecorationProvider` 是宿主定义的**扩展点 + 回调**：文件对象由 VSCode 拥有，插件既不包装也不替换它，只提供 `(uri) => decoration` 的纯映射；装饰的合并、优先级、绘制全部由宿主完成，插件无法读取或修改文件对象本身。
- 因此它是“装饰者意图”的**宿主侧实现**（Provider/回调 + 视图模型），而不是 Decorator 的类结构；这正是把横切展示逻辑从文件模型中解耦出来的目的。

**与适配器（Adapter）模式的关系**：本扩展里真正的 Adapter 在数据边界：
- `SvgOutlineNode`/`SourceRange` → `vscode.DocumentSymbol`/`Range`/`Position`：自有领域模型与宿主接口不兼容，通过 `SvgDocumentSymbolProvider` 内部的转换函数适配；
- `vscode.TextDocument` → `string`：只取 `getText()`，把宿主文档适配成纯逻辑层的输入。

`FileDecorationProvider` 自身也可看作“规则结果 → 宿主可消费的装饰对象”的边界适配，但它没有“接口不兼容的 adaptee + 委托调用”这一 Adapter 核心结构；更准确的定位是**扩展点提供者（Provider）+ 不可变数据对象**。与 Adapter 的共同点是“隔离两侧类型”，不同点是 Adapter 强调委托转发，而它强调宿主渲染、插件只供数据。

### 6.3 复用 Phase 1 的 `XmlTokenizer` / `SvgParser` 的可行性与阻碍

**结论：不可直接复用；只可借鉴其扫描与遍历思路。** 阻碍逐条对应 Phase 1 代码：

1. **没有位置信息（最硬阻碍）**：`src/parser/XmlElement.ts` 只有 `tagName/attributes/children/text`，`src/parser/XmlTokenizer.ts` 全流程不记录 offset/line；而 `DocumentSymbol` 必须提供精确的 `range` 与 `selectionRange`，否则无法跳转、面包屑也不正确。
2. **偏移量被破坏**：`XmlTokenizer.ts:24-30` 的 `stripNoise` 先把注释、`<?xml?>`、DOCTYPE 删掉再扫描，得到的任何 offset 都无法映射回用户原文。
3. **错误处理契约冲突**：`XmlTokenizer.ts:49-79` 对多余结束标签、标签不匹配、多根、根外文本、未闭合一律抛 `SvgParseError`；`94-155` 对属性缺 `=`、未加引号、引号未闭合也抛。而编辑器里“打字到一半的残缺 SVG”是常态，大纲 provider 必须返回 `[]` 且绝不抛出（本实现用 `SvgOutlineParser` 统一 `try/catch` 降级）。
4. **语义校验过强、且会改写展示结果**：`SvgParser.ts:29-58` 要求根必须是 `<svg>`、缺 `id` 时自动命名 `shape-N`（会让“无 id 只显示标签名”的需求失败）、数值/样式非法直接抛错；`DefaultSvgElementFactory.ts:22-77` 只支持 6 种标签，未知标签抛“不支持的标签”，并把 `svg/g` 领域化为 `Group`、丢弃 `xmlns`。大纲需要的是“任意元素的原样标签名”，不能接受这种领域化。
5. **跨项目耦合与任务边界**：VSCode 扩展若相对 import Phase 1 源码，会把两个项目绑死，且要补齐 span/容错就必须修改 Phase 1（本任务明确禁止）。

**可借鉴的部分**：标签扫描状态机、带引号属性解析、错误分类、Visitor 遍历思路。**未来若真复用**，应把 XML 层抽成独立包，让 token 携带 span，并提供“容错模式”（返回部分树 + 诊断而非抛错）；领域映射（图元类型、数值校验）留在 CLI 侧，扩展侧再用 Adapter 把带 span 的语法树转成 `DocumentSymbol`。本子项目因此实现了一个独立的轻量扫描器：不修改原文本、保留 offset、结构错误统一降级。

## 7. 与 Phase 1 的边界

- 不 import、不修改 Phase 1 的任何源码、测试、配置与文档。
- 本子项目自带 `node_modules` 与 `dist`（均在 `.gitignore` 中），不影响根项目的依赖与构建。
- 根目录 `jest` 默认只收集 `*.test.ts` / `*.spec.ts`，本子项目测试统一命名为 `*Test.ts`，因此根 `npm test` 不会执行它们；根 `tsc --noEmit` 会顺带对子项目做类型检查（已通过）。
