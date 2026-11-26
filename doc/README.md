仓库地址：https://github.com/yzzz1823-wq/svg-cli-editor
交付标签：final
文档路径：doc/README.md

# SVG CLI 编辑器 · 架构方案与过程记录

> 用 TypeScript + Node.js 实现的命令行 SVG 编辑器：REPL 逐行读取命令，在内存中维护一棵 SVG 元素树，
> 命令通过 Command 模式支持 undo/redo，`save` / `read` 与 `.svg` 文件互转。
> 当前规模：**53 个测试套件、375 个测试用例 100% 通过**，`npx tsc --noEmit` 零报错。
> Phase 2 里程碑 2 完成四个扩展点与内建能力迁移；里程碑 3 完成配置化插件装配与 `stats`/`dir`；
> 里程碑 4 接入 `box` 复合图形插件，覆盖创建、树标记、属性联动、事务回滚与读回降级；
> 里程碑 5 接入 `modified-star`，以保存基线实现可撤销的脏星号，并补齐 VSCode 扩展的前端交付说明。
> Phase 1 的 32 套件 / 264 用例、M2 的 40 套件 / 289 用例、M3 的 47 套件 / 339 用例与 M4 的 52 套件 / 365 用例保持全绿。
>
> ```bash
> npm run cli        # 启动 REPL（ts-node src/index.ts）
> npm test           # Jest 全量单测（jest --runInBand）
> npx tsc --noEmit   # 静态类型检查
> npm run metrics    # 与 final 标签对比并生成 docs/metrics/phase2-m5.md
> ```

---

## Phase 2 里程碑 5：modified-star 脏标记（当前增量）

> M5 只新增一个 `TreeDecorator` 实现与一层最小宿主服务，**没有修改** `TreeRenderVisitor`、
> `ShapeVisitor`、`Canvas`、`Shape` 或任何编辑命令。`modified-star` 与 `[box]` 是两个互不感知的
> 装饰器，同时注册时按注册顺序拼成 `[box] *`。

### P5.1 标签格式与共存

`modified-star` 在“内容与最近一次保存点不同”的形状行尾追加 `*`。默认可选插件集合为
`stats → dir → box → modified-star`，因此 box 行会同时出现类型标签和脏星号：

```text
svg> create box n1 120 100 160 60 "开始"
svg> create g g1
svg> tree
svg 800x600
├─ n1 [g] [box] *
│  ├─ n1-rect [rect] *
│  └─ n1-label [text] "开始" *
└─ g1 [g] *
```

保存后星号全部消失；再修改任一子部件，该部件及其祖先重新标星：

```text
svg> save out.svg
svg> tree
svg 800x600
├─ n1 [g] [box]
│  ├─ n1-rect [rect]
│  └─ n1-label [text] "开始"
└─ g1 [g]
svg> set n1 width 200
svg> tree
svg 800x600
├─ n1 [g] [box] *
│  ├─ n1-rect [rect] *
│  └─ n1-label [text] "开始" *
└─ g1 [g]
```

规范 §5 的示例把 box 标签写作 `(box)`；M4 的验收明确要求 `[box]`，故当前实现保留 `[box]`
（ADR-0006），M5 不改变该既有契约。`tree` 的表头 `svg 800x600` 不经过 `TreeDecorator`，
所以星号只出现在形状行；规范中 `svg (800x600) *` 是标签格式示意，不是表头契约。若要让表头也标脏，
必须修改渲染器或新增文档级装饰点，M5 明确拒绝为单个插件扩大内核接口。

### P5.2 脏语义：内容基线，而不是编辑命令计数

装饰器在激活时对当前文档拍一次**保存基线**，此后每次渲染都把形状的“内容签名”与基线比较：

| 签名组成 | 作用 |
| --- | --- |
| `tag` | 区分同名的不同类型节点 |
| `captureState()`（`fill`/`stroke`/`strokeWidth` + 子类几何） | 捕获样式与几何修改 |
| 排序后的 `getAttributes()` | 捕获几何、文本内容、`data-kind` 等普通属性 |
| 父节点名 + `siblingIndex` | 捕获移动、重排、换父 |
| 直接子节点名列表（仅容器） | 捕获增删子节点与子节点顺序 |

基线是**按形状名索引的字符串快照**，不是布尔 dirty 位，也没有编辑计数器。因此：

| 操作 | 结果 | 原因 |
| --- | --- | --- |
| 新建节点 | `*` | 基线中没有该名字 |
| 修改属性 / 移动 / 缩放 / 换父 / 重排 | `*` | 签名变化 |
| 增删子节点或调整子节点顺序 | 容器 `*` | 容器的子节点签名变化 |
| `save` 成功 | 全部清除 | 保存成功后重拍基线 |
| `undo` 回到保存点 | 清除 | 内容签名重新等于基线 |
| `redo` 离开保存点 | 重新 `*` | 内容签名再次不同 |
| 撤销到保存点之前的更早状态 | `*` | 与最近保存点不同即脏，符合“内容 vs 上次保存”语义 |
| 调整画布尺寸 | 全部 `*` | 画布宽高是文档基线的一部分 |
| `init` / `read` 替换根 | 重拍基线 | `document` 事件中发现根对象身份变化 |
| 子节点变脏 | 祖先一并 `*` | 容器的 `isDirty` 递归检查后代，不缓存汇总位 |

这就是选择“内容 vs 最近保存”而不是“编辑命令出现即脏”的原因：后者无法在 `undo` 回到保存点时自动清除，
必须再维护命令栈与保存点的对应关系；内容签名让 undo/redo 天然正确，代价是每次 `tree` 要递归比较
整棵子树。当前文档规模下这只是 O(n) 字符串比较，且只在用户执行 `tree` 时发生。

祖先传播采用“渲染时递归判断”，不维护 `dirtyChildren` 计数：撤销子节点修改后祖先会自动恢复干净，
不会出现计数泄漏。已被删除的节点不再出现在树上，其基线条目留在 map 中，属于可接受的小对象开销。

### P5.3 宿主服务与装配顺序

M5 之前组合根先创建 `PluginContext`、后创建 `Canvas`，插件拿不到画布，也没有“保存成功”事件。
M5 在 `src/extension/` 增加最小宿主契约（不是领域内核契约）：

```ts
export interface SaveEventSource {
  subscribe(listener: () => void): () => void;
}

export interface PluginHost {
  readonly canvas: Canvas;
  readonly saveEvents: SaveEventSource;
}

export class SaveEventBus implements SaveEventSource { /* Set<listener> */ }
```

`PluginContext` 增加可选字段 `host?: PluginHost`，`createPluginContext(host?)` 在传入时附加。
组合根顺序调整为：

```text
new Canvas(...)
  → new SaveEventBus()
  → createPluginContext({ canvas, saveEvents })
  → activateBuiltinPlugin()
  → 默认集合或 activatePluginsFromConfig()
  → 用 saveEvents 包装真实 TextFileWriter：
       writeFileSync(path, content, "utf8")
       saveEvents.publish()                 // 只有写入成功才发布
  → CommandFactory / CliApp
```

`SaveCommand` 本身仍只负责导出与写文件，不认识任何插件；保存通知由组合根在 IO 边界发布，
因此配置装配与代码装配共享同一条路径。没有宿主的嵌入场景（单元测试、第三方复用）中
`ModifiedStarPlugin` 仍可注册，装饰器拿不到画布时静默返回 `null`，不会抛错。

插件包 `src/plugins/modified-star/` 的 manifest 为 `name="@svgframe/plugin-modified-star"`，
只声明 `decorators=["modified-star"]`；`ModifiedStarPlugin.activate()` 注册装饰器后调用
`start()` 挂接 `CanvasObserver` 与保存订阅。`TreeDecorator` 新增可选 `dispose()` 生命周期钩子，
注册表 `unregister()` 时调用它解除观察者与订阅，避免插件安装/清单校验回滚后残留监听。

### P5.4 测试、装配一致性与度量

- `tests/plugins/modified-star/ModifiedStarTreeDecorator.test.ts`（10 例）：无画布静默；新建即脏→保存清除；
  编辑→保存→再编辑→逐步撤销回保存点→重做；祖先随后代变脏并在撤销后恢复；增删子节点弄脏容器；
  调整画布尺寸；`load` 替换根；与 box 标签的精确拼接；无宿主安全注册；CLI 端到端
  `create → tree → save → set → undo`。
- `tests/plugins/box/BoxTreeDecorator.test.ts`：默认可选插件下的精确树更新为 `[box] *`，锁定两个装饰器共存。
- `tests/plugins/ConfiguredAssembly.test.ts`：代码装配与根配置装配的会话比较扩展到 `modified-star`，
  断言配置装配同时包含 `box-type-label` 与 `modified-star`，并比较保存前后的 `tree` 输出。
- 设计记录：[`doc/adr/0007-modified-star-dirty-semantics.md`](adr/0007-modified-star-dirty-semantics.md)，
  并回填 [`doc/adr/0003-tree-decorator-ordering.md`](adr/0003-tree-decorator-ordering.md) 的 M5 决策。
- 度量产物：[`docs/metrics/phase2-m5.md`](../docs/metrics/phase2-m5.md) 与 `.json`。

---

## Phase 2 前端部分：VSCode SVG 扩展（A.1–A.3）

> 该部分位于独立子项目 `vscode-svg-ext/`，有自己的 `package.json`、`node_modules` 与构建产物。
> 根 Jest 不收集它的 `*Test.ts`，根 `npx tsc --noEmit` 会检查其源码；本 README 只做交付说明，
> 不修改子项目与 `docs/images/` 中的截图。

### F.1 启动与 F5 调试

```bash
cd vscode-svg-ext
npm install
npm run compile      # tsc -p tsconfig.build.json
npm run typecheck
npm test
```

若 npm 缓存目录不可写，可先设置临时缓存：

```powershell
$env:npm_config_cache = Join-Path $env:TEMP 'dsh-npm-cache-vscode-svg-ext'
```

F5 调试要求 Node ≥ 18、VSCode ≥ 1.85（本机验证于 1.148.0）。**必须直接打开 `vscode-svg-ext/` 文件夹**
（不是仓库根目录），按 F5 选择 “Run Extension”，开发宿主会打开 `fixtures/`：

1. `example.svg`、`broken.svg` 在资源管理器中出现 `[]` 角标，`plain.txt` 与文件夹没有；
2. 打开 `example.svg`，原生 Outline 显示 `svg → g#flow → rect#start / text / line#arrow1` 与
   `g#decisions → rect`；
3. 点击 `rect#start` 跳转到第 3 行，面包屑同步；
4. 插入一个 `<circle>` 并保存，Outline 立即刷新；删掉 `</g>` 后 Outline 变为空且不崩溃；
5. 关闭 `svgExt.fileBadge.enabled` 后角标消失，文件名与内容不变。

### F.2 两个功能与截图

**A.1 文件角标**：`FileDecorationProvider` 对 `.svg` 返回 `badge="[]"`，由
`svgExt.fileBadge.enabled` 控制（默认 `true`）；不改文件名、不写文件内容。

![VSCode 资源管理器中的 SVG 角标](../docs/images/vscode-svg-badge.png)

**A.2 结构大纲**：`DocumentSymbolProvider` 以 `{ pattern: '**/*.svg' }` 注册，节点名为
`标签名#id`（无 id 时只用标签名），`SymbolKind.Object`，`range` 覆盖整个元素、
`selectionRange` 指向开始标签；无缓存，保存即刷新，空文档或语法错误返回空数组。

![VSCode Outline 中的 SVG 结构](../docs/images/vscode-svg-outline.png)

### F.3 A.3 分析：宿主、扩展点与复用边界

- **职责划分**：VSCode 宿主拥有生命周期、UI、文档模型与扩展点接口；插件只拥有“如何从 SVG 文本推导
  符号/角标”的规则，不持有任何 UI 对象。注册通过 `main`、`activationEvents`、`activate`、
  `languages.registerDocumentSymbolProvider`、`window.registerFileDecorationProvider` 与 `disposables`
  完成，回调只接收 `TextDocument`/`Uri` 并返回纯数据，属于依赖倒置。
- **与 GoF Decorator 的区别**：`FileDecorationProvider` 共享“在不修改原对象的前提下附加表现”的意图，
  但它是宿主提供的扩展点，不是包装链；插件只做 `(uri) => decoration` 的纯映射，不负责包装、链式组合或
  合并多个装饰结果，不能把两者当作同一实现模式。
- **Adapter 证据**：`SvgOutlineNode`/`SourceRange` 被适配为 VSCode 的 `DocumentSymbol`/`Range`；
  `TextDocument` 在进入解析器前被适配为 `string`；provider 是“扩展点提供者 + 不可变 DTO”，
  与 CLI 侧 `dir` 的 Adapter 一样，隔离宿主类型与领域类型。
- **Phase 1 解析器复用结论**：不能直接复用 `XmlTokenizer`/`SvgParser`。`src/parser/XmlElement.ts`
  的节点不保存源码偏移，`stripNoise` 会破坏偏移；解析器对错误采取抛异常契约，与编辑器里“半输入、
  非法但不应崩溃”的容忍模式冲突；`SvgParser` 还会自动命名 `shape-N` 且只支持 6 种标签，跨项目耦合。
  可借用的是扫描状态机、属性解析、错误分类与 Visitor 思路；后续应抽取带 span、容忍模式的独立 XML 包。
- **已知边界**：只处理本地 `file` scheme；目录判断是路径后缀启发式，名为 `x.svg` 的文件夹会被误判；
  `.svg` 仍使用 XML 语言模式；解析器只做骨架校验，不校验数值与样式。

---

## Phase 2 里程碑 4：box 复合图形插件（历史）

> 本节记录 `final` 之后新增的 `box` 复合图形插件；它只通过 `ShapeProvider`、`TreeDecorator` 与
> `AttributeHandler` 三个扩展点接入，**没有修改** `TreeRenderVisitor`、`ShapeVisitor`、命令内核或内建插件。
> 下文保留 M4 当时的单标签输出；M5 加入 `modified-star` 后，默认装配会额外追加 `*`，见上一节。
> M3 的装配层与 `stats`/`dir` 说明保留在下一节。

### P4.1 创建、结构与导出

```text
create box <id> <x> <y> <width> <height> "<标题>" [in <容器>]
```

`Box` 继承 `Group`，包含背景 `<rect id="<id>-rect">` 与居中 `<text id="<id>-label">`；
容器带 `data-kind="box"` 标记，因此 `save` 仍是合法 SVG：

```text
svg> create box n1 120 100 160 60 "开始"
svg> tree
svg 800x600
└─ n1 [g] [box]
   ├─ n1-rect [rect]
   └─ n1-label [text] "开始"
```

```svg
<g id="n1" data-kind="box">
  <rect id="n1-rect" x="120" y="100" width="160" height="60" fill="#4a90d9" stroke="#000000" stroke-width="1"/>
  <text id="n1-label" x="200" y="130" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">开始</text>
</g>
```

`[box]` 是 `BoxTreeDecorator` 追加的行尾后缀；`[g]` 仍是既有渲染器的 `getTag()` 主体。
`show` 与控制台回显仍显示 `(g)`，这是复用 `Group` 访问器的有意取舍，避免为单个插件修改 Visitor。
`create ... in <容器>` 可把 box 放进普通 `g` 或另一个 box，嵌套 box 的每一层都会获得 `[box]`。

### P4.2 属性联动与事务

| 属性 | 作用 | 联动 |
| --- | --- | --- |
| `x` / `y` | 背景矩形位置 | 文本重算到几何中心 |
| `width` / `height` | 背景尺寸（必须 > 0） | 文本重算到几何中心 |
| `label` / `text` | 文本内容 | 仅 `<text>` |
| `fill` / `stroke` / `stroke-width` | 背景样式 | 仅 `<rect>` |

`BoxAttributeHandler` 优先级 10、组合规则 `exclusive`，所有子部件写入都通过
`AttributeTransaction`。合法 `set` 在 `commit()` 时只对 box 自身发一次 `set` 事件，只入一个
undo 单元；宽高先写入 rect 再校验 `> 0`，非法值触发 `rollback()` 静默恢复，不产生事件、
不入 undo/redo 栈。必要子部件在 box 仍挂在文档中时不能被单独 `delete`/`addto`。

### P4.3 读回、禁用降级与边界

`BoxShapeProvider` 的优先级为 1，高于内建 `g` 的 0；`canRead` 要求
`tag === "g" && data-kind === "box"`。`finalizeRead` 在子元素构建完后要求恰好一个
`<id>-rect`（`Rect`）和一个 `<id>-label`（`Text`），允许额外子节点以支持嵌套 box；缺失、
重复或类型错误抛出 `SvgParseError`，`ReadCommand` 在 `Canvas.load` 前失败，整次 `read` 被拒绝。

在 `plugins.config.json` 中把 box 条目设为 `"enabled": false` 后：

- 内核与内建图形/命令正常启动，`box` 创建命令报 `unknown shape type: box`；
- 含 `data-kind="box"` 的 SVG 由内建 `GroupShapeProvider` 读成普通 `Group`，不报错；
- `tree` 不再出现 `[box]`，再次 `save` 仍保留 `<g data-kind="box">` 与子元素。

已知边界（本里程碑未改内核）：`ShapeProvider` 不持有 Canvas，无法在 `create` 前检查整棵新子树的
全局 id 冲突；非顶层 box 的 `ungroup` 仍按普通容器展开；`move` 仍可单独平移必要子部件；旧式
`set <id> k=v` 绕过 `AttributeHandler`。详见 ADR-0006。

### P4.4 装配、测试与度量

插件包 `src/plugins/box/` 使用独立 manifest：`name="@svgframe/plugin-shape-box"`，
`contributes.shapes=["box"]`、`decorators=["box-type-label"]`、`attributes=["box-attributes"]`、
`commands=[]`。代码默认集合追加 `./box`（M5 再追加 `./modified-star`），根配置同步为：

```json
{
  "plugins": [
    { "module": "./src/plugins/stats" },
    { "module": "./src/plugins/dir" },
    { "module": "./src/plugins/box" },
    { "module": "./src/plugins/modified-star" }
  ]
}
```

- `tests/plugins/box/BoxPlugin.test.ts`：三个扩展点注册、manifest 名称/contributes、默认实例。
- `tests/plugins/box/BoxShapeProvider.test.ts`：几何/样式/锚点、嵌套创建、非法参数、未加载插件。
- `tests/plugins/box/BoxTreeDecorator.test.ts`：仅 Box 返回 `[box]`、默认可选插件下的精确树 `[box] *`、嵌套标记。
- `tests/plugins/box/BoxAttributeHandler.test.ts`：位置/尺寸/文本/样式联动、单事件单 undo、
  undo/redo、负值/零值中途回滚、非数字写前拒绝、必要子部件删除保护。
- `tests/plugins/box/BoxReadRoundTrip.test.ts`：保存→读回→再保存稳定、坏子部件整次 read 拒绝、
  禁用配置降级为 `Group` 且保留 `data-kind`。
- `tests/plugins/ConfiguredAssembly.test.ts`：代码装配与根配置装配在 box + modified-star
  会话上逐字节一致（M5 起同时断言两个 decorator）。
- 设计记录：[`doc/adr/0006-box-composite-plugin.md`](adr/0006-box-composite-plugin.md)。
- 度量产物：[`docs/metrics/phase2-m4.md`](../docs/metrics/phase2-m4.md) 与 `.json`。

---

## Phase 2 里程碑 3：配置化插件装配与 stats/dir（历史）

> 本节记录 M3 新增的装配层、插件清单校验与两个只读命令插件；M2 的扩展点说明保留在下一节。
> 装配是**增量**的：内置图形与命令始终由组合根先激活，`plugins.config.json` 只控制可选插件，
> 因此禁用全部可选插件后内核仍可正常 `init` / `create` / `help`。

### P3.1 两种装配方式

| 方式 | 入口 | 可选插件来源 | 用途 |
| --- | --- | --- | --- |
| A 代码装配 | `ts-node src/index.ts` | `DEFAULT_OPTIONAL_PLUGINS`（M3 为 `./stats`、`./dir`；M4 追加 `./box`；M5 追加 `./modified-star`） | 默认启动，所有实验要求插件启用 |
| B 配置装配 | `ts-node src/index.ts --config plugins.config.json` | 配置文件 `plugins[]` | 演示启用/禁用与扩展包加载 |

配置只接受显式 `--config <path>` 或 `--config=<path>`，不做自动发现。M3 时的仓库根
[`plugins.config.json`](../plugins.config.json) 如下；M4/M5 已在末尾追加 box 与 modified-star 条目，当前内容见 P4.4：

```json
{
  "plugins": [
    { "module": "./src/plugins/stats" },
    { "module": "./src/plugins/dir" }
  ]
}
```

- `enabled` 缺省为 `true`；把某条改成 `"enabled": false` 即可禁用该插件（例如只保留 `stats`）；被禁用条目完全跳过，不解析模块、不注册命令。
- `options` 原样作为第二个参数传给 `Plugin.activate(context, options)`，由插件自行解释。
- 相对模块路径以**配置文件所在目录**为基准；裸包名按 Node 运行时解析规则查找。
- 每条插件包用最近的 `package.json` 声明 `contributes`（`shapes` / `commands` / `decorators` /
  `attributes`，缺省视为空数组）。加载器用声明集合与实际注册集合做**集合比较**，避免清单与实现漂移。

装配流程（代码与配置两条路径共用同一套解析、安装、校验和回滚）：

```text
src/index.ts
  → new Canvas(...) / new SaveEventBus()     // M5：宿主服务先于插件激活
  → createPluginContext({ canvas, saveEvents })
  → activateBuiltinPlugin()                 // 内置 shapes + commands，始终执行
  → activateDefaultOptionalPlugins()        // A：./stats, ./dir, ./box, ./modified-star
    或 activatePluginsFromConfig(path)      // B：按配置逐条
        → loadPluginModule(module, baseDir)
        → loadPluginManifest(entryPath)
        → installPlugin(): 快照四注册表 → activate → 校验 contributes
             ├─ 成功：保留注册
             └─ 失败：注销本次新增项（含 decorator.dispose），保留先前插件，输出 error 后继续
  → DefaultSvgElementFactory(context.shapes)
  → CommandFactory({commands, shapes, decorators, attributes})
```

失败路径与文案（单条插件失败不阻止 CLI 启动）：

| 场景 | 输出 |
| --- | --- |
| 模块无法解析 | `error: plugin not found: <module>` |
| 模块存在但求值/依赖失败 | `error: plugin failed to load: <module> (<reason>)` |
| 没有 default 导出（也不兼容 CJS 直接导出） | `error: plugin has no default export: <module>` |
| 最近 `package.json` 缺失或非法 | `error: plugin manifest not found/invalid: <module> (...)` |
| `contributes` 与注册集合不一致 | `error: plugin manifest mismatch: <name> (declared: ...; registered: ...)` |
| `activate` 抛错 | `error: plugin failed to activate: <name> (<reason>)` |
| 重复注册 | `error: duplicate registration: <category>/<name>` |
| 配置语法/结构非法 | `error: invalid plugin config`，随后回退到代码默认插件集合 |

`src/plugins/loader/` 是装配层而不是内核：`src/cli/`、`src/core/`、`src/command/` 不 import
`stats`、`dir`、`box`、`modified-star` 或任何可选插件；`src/index.ts` 只 import 装配入口，
新增插件只改配置/插件包，不修改加载器。

**可选插件清单**

| 包 | 注册内容 | 文档依赖 | 卸载/禁用后的行为 |
| --- | --- | --- | --- |
| `src/plugins/builtin/` | 6 个 shape provider + 20 个命令 handler | — | 内置能力，始终由代码装配 |
| `src/plugins/stats/` | `stats` handler | 需要已打开文档 | 命令消失，`help` 无该行，输入报 `unknown command: stats` |
| `src/plugins/dir/` | `dir` handler | 不依赖文档 | 命令消失，`help` 无该行，输入报 `unknown command: dir` |
| `src/plugins/box/` | `box` shape provider、`box-type-label` decorator、`box-attributes` handler | 创建/读回/属性联动需要文档 | `create box` 报未知图形，读回降级为 `Group`，`tree` 不再显示 `[box]` |
| `src/plugins/modified-star/` | `modified-star` decorator | 需要宿主画布与保存事件；无宿主时静默 | `tree` 不再显示 `*`，其余命令不变 |

### P3.2 stats：只读图形统计

`stats` 通过 `CommandHandler` 注册，`requiresDocument() === true`，无文档时仍走通用门禁：

```text
error: no document. use 'init' or 'read' first
```

统计口径：

1. 从 Canvas 根节点的当前子节点顺序开始深度优先遍历；根 `svg` 本身不计入容器数。
2. `Container`（`g` 与 `box`）计入 `containers` 并继续递归；其他图形按 `getTag()` 计为叶子。
3. 叶子类型按**首次出现顺序**输出，`total` 为全部叶子数；容器内的叶子同样计入。
4. 命令返回 `execution: "direct"` 且 `isUndoable() === false`，不触碰 undo/redo 栈。

```text
svg> stats
rect: 3  circle: 1  text: 2  (total 6, containers 2)

svg> stats            # 空文档
(total 0, containers 0)
```

### P3.3 dir：当前工作目录列举与 Adapter

`dir` 不需要文档（`requiresDocument() === false`），可在 `init` / `read` 之前执行；它只读取 CLI 进程的
`process.cwd()`，不读取当前 SVG 文件所在目录，也不修改文档、dirty 状态、CWD 或 undo/redo 历史。

- 只列直接子项，不递归；包含隐藏项，排除 `.`/`..`。
- 排序固定为：目录 → 文件 → 其他，组内按名称升序，保证同一目录稳定输出。
- 格式固定：`[DIR]  name`、`[FILE]  name`、`[OTHER]  name`（标记后两个空格）。
- 符号链接/特殊项归为 `other`，不跟随目标；空目录输出 `(empty directory)`；读取失败输出
  `error: cannot read directory: <path>`，会话继续可用。

Adapter 分工：

| 角色 | 接口/实现 | 职责 |
| --- | --- | --- |
| 命令 | `DirCommand` | 排序、格式化、错误文案，不直接调用 `fs` |
| 端口 | `DirectoryReader` | `readDirectory(path): DirectoryEntry[]` |
| 生产适配器 | `NodeDirectoryReader` | `readdirSync(..., {withFileTypes:true})`，分类并保留隐藏项 |
| 测试替身 | 内存 `DirectoryReader` | 固定条目、空目录、抛错等边界，不触碰真实文件系统 |

### P3.4 命令分发边界

`CliApp` 先查 handler，再执行文档门禁。因此未加载的 `stats`/`dir` 即使在无文档时也返回：

```text
error: unknown command: <name>
```

已加载但需要文档的 `stats` 在无文档时仍返回 `no document. use 'init' or 'read' first`；
`dir` 不触达文档门禁。`help` 由注册表按注册顺序聚合，加载/禁用插件会自动增删对应行。

### P3.5 测试与度量

- `tests/plugins/stats/`：空文档、DFS 首次出现顺序、嵌套容器、total、无 undo、无文档、help、参数。
- `tests/plugins/dir/`：目录/文件/其他排序、隐藏项、空目录、读取失败、真实临时目录与文件路径。
- `tests/plugins/loader/`：四条加载失败路径、manifest 缺失/不匹配、四类注册回滚、重复注册保留旧插件。
- `tests/plugins/ConfiguredAssembly.test.ts`：禁用 `dir` 后 help/分发收敛、无文档未知命令、代码/配置输出逐字节一致、
  非法配置回退、单模块缺失继续。
- 度量脚本把 `src/plugins/loader/` 与 `plugins.config.json` 归为 assembly；M3 产物为
  [`docs/metrics/phase2-m3.md`](../docs/metrics/phase2-m3.md) 与 `.json`，M4 产物见 P4.4。
- 设计记录：[`doc/adr/0005-plugin-assembly-and-directory-adapter.md`](adr/0005-plugin-assembly-and-directory-adapter.md)
  说明增量装配、快照回滚、manifest 集合校验、未知命令优先级与 `dir` 端口/适配器取舍。

```plantuml
@startuml
skinparam componentStyle rectangle
package "组合根" {
  [src/index.ts\n--config 解析] as Index
}
package "装配层 assembly" {
  [PluginConfigLoader] as Config
  [PluginModuleLoader] as Module
  [PluginManifest] as Manifest
  [PluginInstaller\nstaging + rollback] as Installer
  [DefaultPlugins\n代码默认集合] as Defaults
}
package "插件 plugin" {
  [@svgframe/plugin-builtin] as Builtin
  [@svgframe/plugin-stats] as Stats
  [@svgframe/plugin-dir] as Dir
}
database "配置" {
  [plugins.config.json] as Json
}
package "内核 kernel" {
  [PluginContext\n四个注册表] as Context
  [CliApp / CommandFactory] as Cli
}
Index --> Defaults
Index --> Config
Index --> Installer
Config --> Json : 读取
Config --> Module
Module --> Manifest
Config --> Installer
Defaults --> Installer
Installer --> Context : activate + 校验
Builtin ..> Installer
Stats ..> Installer
Dir ..> Installer
Context --> Cli
@enduml
```

---

## Phase 2 里程碑 2：CLI 插件式重构（历史）

> 本节记录 `final` 之后新增的扩展点骨架与无损迁移；Phase 1 的架构说明与过程记录保留在后续章节。
> 本阶段**只**完成接口、注册表、默认内建能力迁移与契约测试；`stats`、`dir`、`box`、`modified-star`
> 与 `plugins.config.json` 加载器当时留给后续里程碑；M3 完成 `stats`/`dir` 与加载器，M4 完成 `box`、
> 属性传播与 `[box]` 装饰器，M5 完成 `modified-star` 的可撤销脏标记。

### P2.1 四个扩展点

| 扩展点 | 接口位置 | 职责 | 内核如何使用 |
| --- | --- | --- | --- |
| `ShapeProvider` | `src/extension/ShapeProvider.ts` | 一种图形类型同时负责 CLI 创建与 SVG 标签读回 | `ShapeRegistry` 按类型名创建、按 `canRead`/`getPriority` 读回，子树构建完后调用可选 `finalizeRead` |
| `CommandHandler` + `CommandRegistry` | `src/extension/CommandHandler.ts`、`CommandRegistry.ts` | 命令注册、别名、`help` 行聚合与调用翻译 | `CliApp` 只依赖 `CommandResolver`；`CommandRegistry` 返回 `CommandRequest`（`managed` / `direct`），不再 `switch (verb)` |
| `TreeDecorator` + `TreeDecoratorRegistry` | `src/extension/TreeDecorator.ts`、`TreeDecoratorRegistry.ts` | 在结构树每行行尾追加标签 | `TreeRenderVisitor` 只调用注册表；无标签时输出逐字节不变；M5 增加可选 `dispose()` 以释放观察者/订阅 |
| `AttributeHandler` + `AttributeHandlerRegistry` | `src/extension/AttributeHandler.ts`、`AttributeHandlerRegistry.ts` | 某类图形对特定属性的领域化修改、优先级/组合规则 | `SetAttributeCommand` 在 `AttributeTransaction` 中调用 handler；一次 `set` 一个 undo 单元，失败整体回滚 |

M5 另在 `src/extension/PluginHost.ts` 增加宿主服务契约（`PluginHost` / `SaveEventSource` / `SaveEventBus`），
它不属于四个扩展点，只用于把组合根持有的画布与保存事件显式传给需要状态的插件。

默认装配不隐式注入能力：`createBuiltinShapeRegistry()` / `createBuiltinCommandRegistry()` 显式激活
`BuiltinShapePlugin` / `BuiltinCommandPlugin`；空注册表不会凭空提供内建图形或命令。

### P2.2 目录与装配

| 目录 / 文件 | Phase 2 职责 |
| --- | --- |
| `src/extension/` | 内核侧扩展点接口、请求/上下文值对象、四个注册表、`AttributeTransaction`、`Plugin`/`PluginContext`、M5 的 `PluginHost`/`SaveEventBus` |
| `src/plugins/builtin/shapes/` | 六种内建图形的 `ShapeProvider`（`Group`/`Rect`/`Circle`/`Ellipse`/`Line`/`Text`） |
| `src/plugins/builtin/commands/` | 19 个内建 `CommandHandler`（`undo` 同时承载 `redo`，`delete`/`move`/`exit` 带旧别名，`add` 为隐藏兼容命令） |
| `src/plugins/builtin/BuiltinShapePlugin.ts` | 内建图形注册插件 + `createBuiltinShapeRegistry()` |
| `src/plugins/builtin/BuiltinCommandPlugin.ts` | 按旧 `help` 顺序注册内建命令 + `createBuiltinCommandRegistry()` |
| `src/cli/CommandFactory.ts` | 兼容适配器：保留旧构造签名与 `create()`，内部委托 `CommandRegistry`/`CommandResolver` |
| `src/parser/DefaultSvgElementFactory.ts` | 兼容适配器：保留 `SvgElementFactory.create()`，内部委托 `ShapeRegistry` |
| `src/index.ts` | 组合根：先建 Canvas/`SaveEventBus`，再建四个注册表与宿主上下文，激活内建/可选插件，注入 `CommandFactory` 与 `CliApp` |

依赖方向是单向的：

```text
src/index.ts（组合根）
   ├──> src/plugins/builtin（装配内建实现）
   ├──> src/cli（驱动）
   │       └──> src/extension（只依赖接口）
   ├──> src/parser（只依赖 SvgElementFactory 接口）
   └──> src/core / src/shapes / src/visitor / src/io / src/errors

src/plugins/builtin ──> src/extension（接口）
                    └──> src/core / src/shapes / src/command / src/visitor / src/parser / src/io
src/extension ──> src/core / src/command / src/visitor / src/parser / src/io / src/errors
```

`src/extension/` 不 import `src/cli` 或 `src/plugins`；命令层通过 `src/io/EchoSilencer.ts` 端口使用回显抑制，
不再反向依赖 `ConsoleEchoObserver`；`ParsedInvocation` 只是 `CommandInvocation` 的兼容别名。

### P2.3 关键数据流

**命令分发**（M3 起先判未知命令，再执行文档门禁）：

```text
CliApp.executeLine
  → resolver.findHandler(verb)
  → handler.requiresDocument()
  → handler.create(invocation, context) : CommandRequest
      ├─ managed → CommandManager.execute(command)   // 编辑命令，入 undo 栈
      └─ direct  → command.execute()                 // help/tree/show/undo/redo/exit/无参 canvas
```

**图形创建与读回**：

```text
create/add → Create/AddCommandHandler → ShapeRegistry
  → provider.createFromPositional / createFromAttributes → Shape
read       → SvgParser → ShapeRegistry.create(tag, ...)
  → provider.canRead → provider.read → 递归 buildChildren → provider.finalizeRead?
```

**属性修改事务**：

```text
set <id> <attr> <value>
  → SetCommandHandler → AttributeHandlerRegistry.resolve(shape, attr)
      ├─ 命中 → SetAttributeCommand(options) → AttributeTransaction
      │           handler.apply(...) 逐次写入；成功 commit（唯一 set 事件）
      │           抛错 → rollback（静默恢复）→ rethrow；CommandManager 不入栈
      └─ 未命中 → Phase 1 内核白名单（AttributePatchParser）→ 旧快照路径
```

`AttributeTransaction` 在首次写入前按图形快照（`captureState`），因此一个 `set` 无论写多少子部件都只对应
一个 undo 单元；`undo()` 逆序写回并再发一次 `set` 事件。组合规则为“优先级降序 + 注册序升序”，
`exclusive` 截断、`chain` 继续累积。

### P2.4 设计记录（ADR）与度量

| 记录 | 内容 |
| --- | --- |
| [`doc/adr/0001-extension-registry-boundaries.md`](adr/0001-extension-registry-boundaries.md) | 内核只依赖接口、默认插件装配、兼容适配器与禁用行为 |
| [`doc/adr/0002-attribute-handler-transaction.md`](adr/0002-attribute-handler-transaction.md) | 属性处理器如何定位目标、组合、事务、回滚与 undo |
| [`doc/adr/0003-tree-decorator-ordering.md`](adr/0003-tree-decorator-ordering.md) | 行尾标签的状态封装、注册顺序与无标签逐字节兼容 |
| [`doc/adr/0004-command-dispatch-and-help.md`](adr/0004-command-dispatch-and-help.md) | 命令分发、help 聚合、别名与 Phase 1 错误顺序兼容（M3 修订未知命令优先级） |
| [`doc/adr/0005-plugin-assembly-and-directory-adapter.md`](adr/0005-plugin-assembly-and-directory-adapter.md) | M3 配置装配、manifest 校验、回滚、未知命令优先级与 `dir` Adapter |
| [`doc/adr/0006-box-composite-plugin.md`](adr/0006-box-composite-plugin.md) | M4 box 继承 Group、`data-kind` 读回、`[box]` 标签、属性联动事务与禁用降级 |
| [`doc/adr/0007-modified-star-dirty-semantics.md`](adr/0007-modified-star-dirty-semantics.md) | M5 内容基线脏语义、祖先传播、宿主保存事件、注册顺序与根行限制 |

度量脚本 `scripts/metrics.ts` 以 `final` 标签为基准，对比当前工作区的文件清单、行数与 TypeScript AST
圈复杂度（排除 `vscode-svg-ext/`、`node_modules/`、`docs/images/`、`docs/metrics/` 等）；M2 产物为
[`docs/metrics/phase2-m2.md`](../docs/metrics/phase2-m2.md) 与 `.json`，M3/M4/M5 产物分别为
`phase2-m3`、`phase2-m4`、`phase2-m5`。

**M2 时明确留到后续的工作**：`stats`/`dir` 命令插件、`box` 复合图形与 `set label`/`fill` 传播、`modified-star`
与树标签、`plugins.config.json` 加载器与插件清单校验。其中 `stats`、`dir` 与加载器已在 M3 完成；
`box`、属性传播与 `[box]` 装饰器已在 M4 完成；`modified-star` 与保存基线脏语义已在 M5 完成，
Phase 2 里程碑 2–5 的规划项已全部落地。

---

## 1. 架构方案

### 1.1 模块划分

代码全部位于 `src/`，按"领域内核 → 整类操作 → 命令 → 交互"分层，每个目录只负责一类职责：

| 目录 | 职责 | 主要类型 |
| --- | --- | --- |
| `src/errors/` | 统一异常体系，所有可预期失败都转成可读文案 | `EditorError`、`CommandError`、`ParseError`、`SvgParseError`、`CliError`、`PluginError` |
| `src/core/` | 领域内核：图形基类、组合结构、画布聚合根、样式/属性值对象、事件与观察者、容器工厂接口 | `Shape`、`Container`、`Canvas`、`ShapeStyle`、`SvgAttributes`、`AttributePatch`、`CanvasEvent`、`CanvasSubject`、`CanvasObserver`、`ContainerFactory`、`DefaultContainerFactory` |
| `src/shapes/` | 六种具体图形的几何与组合实现；只实现自己的几何钩子 | `Rect`、`Circle`、`Ellipse`、`Line`、`Text`、`Group` |
| `src/visitor/` | 对图形的"整类操作"：树形渲染、SVG 序列化、属性明细 | `ShapeVisitor`、`TreeRenderVisitor`、`SvgExportVisitor`、`ShapeDetailVisitor` |
| `src/command/` | 命令抽象、撤销/重做栈、全部编辑命令与 CLI 控制命令 | `Command`、`BaseCommand`、`HistoryStack`、`CommandManager`、`SetAttributeCommand`、`AttributePatchParser`，以及编辑命令与 `HelpCommand`/`TreeCommand`/`CanvasInfoCommand`/`UndoCommand`/`RedoCommand`/`ExitCommand` |
| `src/extension/` | **Phase 2 内核扩展点**：接口、注册表、插件上下文、宿主服务、属性事务 | `ShapeProvider`、`ShapeRegistry`、`CommandHandler`、`CommandRegistry`、`CommandResolver`、`CommandRequest`、`TreeDecorator`、`TreeDecoratorRegistry`、`AttributeHandler`、`AttributeHandlerRegistry`、`AttributeTransaction`、`Plugin`、`PluginContext`、`PluginHost`、`SaveEventBus` |
| `src/plugins/builtin/` | **Phase 2 默认插件**：六图形 provider + 内建命令 handler + 组合 `Plugin` 实现 | `BuiltinCompositePlugin`、`BuiltinShapePlugin`、`BuiltinCommandPlugin`、各 `*ShapeProvider`、各 `*CommandHandler` |
| `src/plugins/loader/` | **M3 装配层**：模块解析、manifest 校验、安装/回滚、配置解析与默认插件集合 | `loadPluginModule`、`loadPluginManifest`、`installPlugin`、`readPluginConfig`、`activateConfiguredPlugins`、`activateBuiltinPlugin`、`activateDefaultOptionalPlugins` |
| `src/plugins/stats/` | **M3 只读统计插件**，独立 `package.json` 声明 `contributes.commands` | `StatsPlugin`、`StatsCommandHandler`、`StatsCommand`、`collectDocumentStats` |
| `src/plugins/dir/` | **M3 目录列举插件**，Adapter 端口与实现分离 | `DirPlugin`、`DirCommandHandler`、`DirCommand`、`DirectoryReader`、`NodeDirectoryReader` |
| `src/plugins/box/` | **M4 box 复合图形插件**，同时贡献 shape/decorator/attribute 三类扩展 | `Box`、`BoxShapeProvider`、`BoxTreeDecorator`、`BoxAttributeHandler`、`BoxPlugin` |
| `src/plugins/modified-star/` | **M5 脏标记插件**，只贡献 decorator，状态保存在实例字段 | `ModifiedStarTreeDecorator`、`ModifiedStarPlugin` |
| `plugins.config.json` | **M3 起的配置装配入口**；只列可选插件，内置能力始终由组合根装配 | `plugins[].module/enabled/options`（当前四条：stats/dir/box/modified-star） |
| `src/cli/` | 交互层：行解析、REPL 驱动、终端回显观察者、命令兼容适配器 | `CliParser`、`CliApp`、`CommandFactory`、`ParsedInvocation`（`CommandInvocation` 别名）、`ConsoleEchoObserver`、`LineReader` |
| `src/parser/` | 手写 XML 解析与 SVG → 领域对象的映射 | `XmlTokenizer`、`XmlElement`、`SvgParser`、`SvgReader`、`ParsedDocument`、`SvgElementFactory`、`DefaultSvgElementFactory`（`ShapeRegistry` 兼容适配器） |
| `src/io/` | 外部 IO 端口（只定义接口，实现由入口注入） | `TextFileStore`、`TextFileWriter`、`OutputWriter`、`EchoSilencer` |
| `src/index.ts` | **组合根**：先建 Canvas/`SaveEventBus`，再创建四个注册表与宿主上下文，激活内建/可选插件，组装依赖并启动 REPL | `main()` |

`tests/` 按被测模块分目录：`tests/core/`（含 Shape 基类与 Canvas/Container 组合语义）、`tests/visitor/`、
`tests/parser/`、`tests/command/`、`tests/cli/`、`tests/extension/`（四个注册表与 provider 契约）、
`tests/plugins/`（默认装配/禁用行为，含 `box/` 五个套件与 `modified-star/` 一个套件），另有
`tests/helpers/` 存放测试替身（`StubShape`、`StubContainerFactory`、`FakeOutputWriter`、`CliHarness` 等）；
`shapes/` 与 `io/`、`errors/` 的细节通过上述用例间接覆盖。

### 1.2 重构前后的模块依赖图（PlantUML）

#### 1.2.1 重构前（`final` 标签的核心组件）

```plantuml
@startuml
skinparam componentStyle rectangle
skinparam packageStyle rectangle

package "组合根" {
  [src/index.ts\nmain() 装配] as Index
}

package "cli/ 交互层" {
  [CliApp\nREPL 驱动] as CliApp
  [CliParser\n行 → ParsedInvocation] as CliParser
  [CommandFactory / CommandResolver\n注册表兼容适配器] as CommandFactory
  [ConsoleEchoObserver] as Echo
}

package "command/ 命令层" {
  [CommandManager\nundo/redo] as Manager
  [HistoryStack\n容量 100] as History
  [具体命令 ×21] as Commands
}

package "core/ + shapes/ 领域层" {
  [Canvas\n聚合根 Subject] as Canvas
  [Container / Group\nComposite] as Container
  [Shape 抽象基类\n+ 六种图形] as Shapes
  [CanvasEvent / CanvasObserver] as Event
}

package "visitor/ 整类操作" {
  [TreeRenderVisitor] as TreeVisitor
  [SvgExportVisitor] as ExportVisitor
  [ShapeDetailVisitor] as DetailVisitor
}

package "parser/ io/ errors/ 基础设施" {
  [SvgParser / SvgReader] as Parser
  [TextFileStore / TextFileWriter / OutputWriter] as Ports
  [EditorError 家族] as Errors
}

Index --> CliApp
Index --> CommandFactory
Index --> Canvas
Index --> Parser
Index --> Ports
Index --> Shapes
CliApp --> CliParser
CliApp --> Manager
CliApp --> Echo
CliApp --> CommandFactory : resolve
Commands --> TreeVisitor
CommandFactory --> Commands
CommandFactory --> Shapes
Manager --> History
Manager --> Commands
Commands --> Canvas
Commands --> Container
Commands --> ExportVisitor
Commands --> DetailVisitor
Commands --> Parser
Commands --> Ports
Canvas --> Container
Canvas --> Event
Canvas --> Shapes
Container --> Shapes
Shapes --> TreeVisitor : accept()
Shapes --> DetailVisitor : accept()
Parser --> Shapes
Parser --> Ports
Parser --> Errors
@enduml
```

（箭头表示"依赖/调用"方向；`Shapes --> TreeVisitor` 是 `accept()` 的静态分派入口，实际实现类由调用方注入。
重构前组合根直接实例化命令工厂、六个图形与解析器，没有扩展点、加载器或可选插件。）

#### 1.2.2 重构后（当前工作区，M5）

```plantuml
@startuml
skinparam componentStyle rectangle
skinparam packageStyle rectangle

package "组合根 assembly" {
  [src/index.ts\n--config + 宿主服务] as Index
  [DefaultPlugins\n代码默认集合] as Defaults
  [PluginConfigLoader\n配置解析] as Config
  [PluginInstaller\nstaging + rollback] as Installer
  [PluginManifest] as Manifest
}

package "扩展点 extension" {
  [PluginContext\n四个注册表 + 可选 host] as Context
  [PluginHost\nCanvas + SaveEventBus] as Host
  [ShapeRegistry] as ShapeReg
  [CommandRegistry] as CommandReg
  [TreeDecoratorRegistry] as DecorReg
  [AttributeHandlerRegistry] as AttrReg
}

package "可选插件 plugins" {
  [@svgframe/plugin-builtin] as Builtin
  [stats] as Stats
  [dir] as Dir
  [box\nshape + decorator + attributes] as Box
  [modified-star\ndecorator] as Star
}

package "内核 kernel" {
  [Canvas\n聚合根 Subject] as Canvas
  [CommandFactory / CliApp] as Cli
  [具体命令 ×21] as Commands
  [Tree / Export / Detail Visitor] as Visitors
  [SvgParser / 文件端口] as Infra
}

Index --> Canvas
Index --> Host : saveEvents.publish()
Index --> Context
Index --> Defaults
Index --> Config
Index --> Cli
Defaults --> Installer
Config --> Manifest
Config --> Installer
Installer --> Context : activate + 校验 contributes
Builtin ..> Installer
Stats ..> Installer
Dir ..> Installer
Box ..> Installer
Star ..> Installer
Context --> ShapeReg
Context --> CommandReg
Context --> DecorReg
Context --> AttrReg
Host --> Canvas
Star --> Host : 读取画布与保存事件
Star --> DecorReg
Box --> ShapeReg
Box --> DecorReg
Box --> AttrReg
ShapeReg --> Cli
CommandReg --> Cli
DecorReg --> Cli
AttrReg --> Cli
Cli --> Commands
Commands --> Canvas
Commands --> Visitors
Commands --> Infra
@enduml
```

对比要点：重构前只有"组合根 → 命令/领域/解析器"的单向硬编码依赖；重构后组合根只依赖装配入口，
新增的 `PluginInstaller` 统一负责加载、清单校验与回滚，插件只依赖 `src/extension/` 的接口与宿主服务。
内核没有反向 import `stats`/`dir`/`box`/`modified-star`，`CommandFactory` 退化为
`CommandRegistry` 的兼容适配器，`TreeRenderVisitor` 通过可选装饰器注册表追加后缀。
两种装配方式的逐项对照见 P2.2 与 P3.1，目录级依赖表见 1.4。

### 1.3 设计模式的落地

#### 1.3.1 Command 模式：撤销/重做栈

- `src/command/Command.ts` 定义四个成员：`getName()`、`execute()`、`undo()`、`isUndoable()`。语义上 `execute` 负责正向变更，`undo` 负责精确逆向，命令本身只做"请求转发"，真正的状态修改落在 `Canvas` / `Container` / `Shape` 的领域方法里。
- `BaseCommand` 提供命令名与默认 `isUndoable() = true`，子类只写正/逆向逻辑。
- `HistoryStack` 是纯 LIFO 栈：默认容量 100，超过容量丢弃最早的一条；`snapshot()` 返回只读副本便于断言。
- `CommandManager` 是唯一的历史入口：
  - `execute(command)`：先执行；`isUndoable()` 为真则压入 undo 栈并清空 redo 栈；为假则**清空两个栈**（文档类命令之后禁止 undo/redo，与规范 4.3 一致）；
  - `undo()`：弹出 undo 栈顶、调用 `undo()`、压入 redo 栈；
  - `redo()`：弹出 redo 栈顶、重新 `execute()`、压回 undo 栈；
  - 空栈时 `undo/redo` 抛 `CommandError`。
- **一条编辑命令 = 一个撤销单元**：`group g1 r1 c1 t1` 整体一个单元；`RemoveShapeCommand` 在撤销时按"原父容器 + 原下标"精确插回；`GroupCommand` 记住每个成员的原父容器与下标；`UngroupCommand` 记住成员名单与组的位置，撤销时重新成组并插回原位。
- 文档类命令 `InitCommand`、`ReadCommand`、`SaveCommand`、`CanvasCommand`（改尺寸）返回 `isUndoable() = false`，执行后双栈清空；显示/控制类 `tree` / `show` / `help` / `undo` / `redo` / `exit` 由注册表标记为 `direct`，由 `CliApp` 直接执行，不经过 `CommandManager`。

#### 1.3.2 Composite 模式：`<g>` 与叶子统一操作

- `Shape` 是 Component，`Container` 是 Composite 基类，`Group` 是具体 Composite，`Rect/Circle/Ellipse/Line/Text` 是 Leaf。
- `Container` 维护 `children` 列表和子节点的 `parent` 指针（`append` / `insertAt` / `remove`），根节点由 `Canvas` 持有。
- `Group.translate()` / `Group.scale()` 递归作用到全部后代，因此 `move` / `scale` 命令**不需要判断图形类型**：对叶子与容器调用同一方法即可。
- `delete` 容器时整棵子树一起摘除；`findShape()` 在 `Canvas` 内部递归查找，命令只按 id 定位。
- `group` / `ungroup` 保持"组占据原位置、子节点保持相对顺序"的 Composite 语义；`addto` 把节点挪到目标容器末尾。

#### 1.3.3 Template Method 模式：属性与几何处理

`Shape.applyPatch()` 与 `Shape.captureState()` 固定了算法骨架，把差异留给子类的钩子：

```ts
applyPatch(patch)      // 基类：applyStyle(patch) → applyGeometry(patch)
captureState()         // 基类：样式快照 → captureGeometry(snapshot)
applyStyle()           // 基类私有：fill / stroke / strokeWidth 统一处理
applyGeometry()        // 子类实现：本类型的几何字段
captureGeometry()      // 子类实现：把几何字段写进快照
assertSupported()      // 基类提供：白名单校验，拒绝不支持的键
```

- 六种图形只实现 `applyGeometry` / `captureGeometry` / `getTag` / `translate` / `scale` / `accept` 六个钩子，样式、快照格式、错误文案零复制。
- `SetAttributeCommand` 在 `execute()` 里先 `captureState()` 存快照，再让 `Canvas.setShapeAttributes()` 调用 `applyPatch()`；`undo()` 把整份快照整体写回——**不依赖属性修改顺序**，避免在命令里写逐字段回滚。
- 旧式 `set a=b` 的属性名/别名映射在 `AttributePatchParser` 统一校验并报 `unknown attribute` / `不支持的属性`；"该图形是否支持此几何键"再在 `Shape.assertSupported()` 做领域级二次校验，两层各司其职。Phase 2 的 `AttributeHandler` 路径则先由注册表决定领域语义，未命中才回退到这条内核白名单。

#### 1.3.4 Visitor 模式：不破坏封装的属性访问

- `Shape.accept<R>(visitor)` 是唯一的类型分派点；`ShapeVisitor<R>` 声明 `visitRect / visitCircle / visitEllipse / visitLine / visitText / visitGroup`。
- 三个实现分别承担一种"整类操作"：
  - `TreeRenderVisitor`：`tree` 命令的树形文本；
  - `SvgExportVisitor`：`save` 的 SVG 序列化；
  - `ShapeDetailVisitor`：`show` 的属性明细。
- `ShowCommand` **不读取任何私有字段**，只把图形交给 `ShapeDetailVisitor`，由访问者通过公开访问器（`getStyle()`、几何 getter、`getAttributes()`）取数，满足"不破坏封装"；`TreeRenderVisitor` 也一样，回显与序列化都不需要 `instanceof`。
- 新增一种整类操作（例如导出 JSON）只需新增一个 Visitor 实现，图形类不动。

#### 1.3.5 Observer 模式：画布事件广播

- `Canvas extends CanvasSubject`：`attach/detach` 维护观察者清单，`notify(event)` 遍历快照广播。
- `CanvasEvent` 携带 `operation`（`add` / `remove` / `move` / `scale` / `set` / `group` / `ungroup` / `reorder` / `document`）与相关图形，由 `Canvas` 在每次状态变更后发出。
- `ConsoleEchoObserver` 实现 `CanvasObserver`，把事件翻译成 "`rect#r1 moved to (130,20)`" 这类回显；测试用 `RecordingObserver` 记录事件做断言。
- 收益：命令只调用 `Canvas` 的领域方法，**回显与 CLI 完全解耦**；将来接入 GUI 或日志观察者只需新增 `CanvasObserver`。

#### 1.3.6 两处按名字分派已收口为注册表（规范 2.1，Phase 2 已落地）

Phase 1 允许的两处"命令名/类型名 → 实现"分派，在 Phase 2 里程碑 2 已全部迁到 `src/extension/` 的注册表；
`CommandFactory` 与 `DefaultSvgElementFactory` 只保留兼容适配职责：

| # | 原分派点 | 现注册表 | 内建装配 | 兼容适配器 |
| --- | --- | --- | --- | --- |
| 1 | `CommandFactory.create(invocation)` 的 `switch (verb)` | `CommandRegistry` + `CommandHandler`（canonical/aliases/help/requiresDocument/create） | `BuiltinCommandPlugin` 按旧 help 顺序注册 19 个 handler（`add` 隐藏，`undo` 承载 `redo`） | `CommandFactory.create()` 委托 `createRequest().command` |
| 2 | `CommandFactory.createShape(args)` 的 `switch (type)`；`DefaultSvgElementFactory.create(tag)` 的 `switch (tag)` | `ShapeRegistry` + `ShapeProvider`（创建名/add 名/`canRead`/`getPriority`/`read`/`finalizeRead?`） | `BuiltinShapePlugin` 注册六个 provider | `DefaultSvgElementFactory` 委托 `ShapeRegistry.create()` |

除这两处外，全仓没有 `switch (tag)`、没有 `if (shape instanceof Rect)`：容器/叶子的差异靠 Composite 多态，
整类操作差异靠 Visitor。新增图形或命令只需新增 provider/handler 并注册，内核与 `CliApp` 不需要改动。
详见 [ADR-0001](adr/0001-extension-registry-boundaries.md)。

### 1.4 依赖方向规则

**单向依赖链**：`errors` ← `core` ← `shapes` ← `visitor` / `parser` / `io` ← `command` ← `extension` ← `cli` ← `index.ts`；
`extension` ← `plugins/builtin` ← `index.ts`（箭头指向依赖方）。`src/extension/` 不 import `src/cli` 或
`src/plugins`；`src/cli/CliApp.ts` 只依赖 `CommandResolver` 接口。

| 层 | 可以依赖 | 明确禁止 |
| --- | --- | --- |
| `errors/` | 无（最底层） | 任何模块 |
| `core/` | `errors`、`visitor` 的**接口类型** | `shapes` 具体类（仅默认工厂一处装配例外）、`command`、`cli` |
| `shapes/` | `core`、`visitor` 接口、`errors` | `command`、`cli`、`parser` |
| `visitor/`、`parser/`、`io/` | `core`、`shapes`、`io` 端口 | `command`、`cli` |
| `command/` | `core`、`shapes`、`visitor`、`parser`、`io` 端口、`errors` | **`cli` 的任何具体类**（`CliApp`、`CliParser`、`CommandFactory`、`ConsoleEchoObserver`）；回显静默经 `io/EchoSilencer` 端口 |
| `extension/` | `core`、`command`、`visitor`/`parser`/`io` 的**接口类型**、`errors` | `cli`、`plugins`、`index.ts`、任何具体插件；不反向依赖装配 |
| `plugins/builtin/` | `extension` 接口、`core`/`shapes`/`command`/`visitor`/`parser`/`io` 公开抽象、`errors` | `cli`、`index.ts`、其他插件内部实现 |
| `plugins/box/` | `extension` 接口、`core`/`shapes`/`errors` 公开抽象 | `cli`、`plugins/builtin`、`plugins/loader`、`index.ts` |
| `plugins/modified-star/` | `extension` 接口、`core` 的 `Canvas`/`Container`/`Shape` 与 `CanvasObserver`、`errors` | `cli`、`other plugins`、`plugins/loader`、`index.ts`；不 import `box` |
| `cli/` | `extension` 与以下各层 | 不得被任何下层反向依赖；`CommandFactory` 是兼容装配适配器，允许依赖 `plugins/builtin` |
| `index.ts` | 所有层（组合根） | 除它之外不允许别处 `new` 具体实现 |

**为什么禁止高层领域反向依赖 CLI 细节**：

1. **可复用**：命令层与领域层不依赖终端 REPL，才能被未来 GUI、agent 协议、批处理脚本直接复用（本项目 `CommandFactory` 已被 `CliApp` 与集成测试的 `CliHarness` 两种驱动共用）。
2. **可测试**：领域层只依赖 `ContainerFactory`、`OutputWriter`、`TextFileStore`、`TextFileWriter` 等端口接口，测试可以注入内存替身，不需要启动 REPL。
3. **可演进**：换输出端（终端 → WebSocket）只改 `cli/` 与组合根，命令与领域零改动。

**已登记的装配/类型例外**（不构成内核反向依赖）：

| 例外 | 说明 | 处理 |
| --- | --- | --- |
| `core/Shape.ts`、`shapes/*.ts` → `visitor/ShapeVisitor` | `import type` 仅类型引用，是 Visitor 模式固有的"双向协作"；编译后无任何运行时引用 | 接受；`accept()` 只声明接口，实现由调用方注入 |
| `core/DefaultContainerFactory.ts` → `shapes/Group` | 默认装配实现，测试可替换为 `StubContainerFactory` | 登记为领域内默认装配；若严格分层可上移到组合根 |
| `cli/CommandFactory.ts` → `plugins/builtin/*` | 旧构造签名兼容适配器，未显式注入注册表时装配内建插件 | 仅装配级；`CliApp` 只接触 `CommandResolver`，内核不依赖该适配器 |
| `parser/DefaultSvgElementFactory.ts` → `plugins/builtin/BuiltinShapePlugin` | 旧 `SvgElementFactory` 签名兼容适配器 | 仅装配级；`SvgParser` 只依赖 `SvgElementFactory` 接口 |

### 1.5 变化点假设

| # | 变化点 | 可能的影响面 | 预留的设计 / 结论 |
| --- | --- | --- | --- |
| 1 | **新增图形类型**（如 `box` 复合图形、ShapeProvider 插件） | 图形创建/读回、序列化标记 | **已由 M4 验证**：`src/plugins/box/` 注册优先级 1 的 provider，用 `finalizeRead` 校验必备子部件，并复用 `Group` 容器语义；装饰器与属性处理器分别接入另外两个扩展点。**代价已接受**：`show`/回显仍按 `g` 展示；若需独立 `visitBox`，仍要修改 `ShapeVisitor` |
| 2 | **新的导出格式**（PNG / PDF / JSON） | 序列化逻辑 | 新增 `ShapeVisitor` 实现即可，图形类与命令零改动 |
| 3 | **属性扩展**（渐变、字体、`transform`） | `AttributePatch`、白名单、`AttributeHandler` | `SvgAttributes` 保留"原样属性桶"用于序列化；领域化属性由 `AttributeHandler` 注册表处理，未命中才走 `AttributePatchParser` 的 Phase 1 白名单；几何键校验集中在 `Shape.assertSupported()` |
| 4 | **显示格式调整**（tree / show 文案） | 显示逻辑 | `TreeRenderVisitor` / `ShapeDetailVisitor` 独立，不影响领域与命令 |
| 5 | **IO 通道变更**（浏览器下载、远程存储、内存） | 文件读写 | `TextFileStore` / `TextFileWriter` / `OutputWriter` 三个端口接口，入口注入实现 |
| 6 | **撤销粒度调整**（宏命令、事务合并） | 历史管理 | `Command` 抽象 + `CommandManager` 隔离；可新增 `CompositeCommand` 组合多条命令，调用方不变 |
| 7 | **交互通道增加**（GUI、agent 协议） | 驱动方式 | 命令层不依赖 cli，可直接复用 `CommandFactory` + `CommandManager`；REPL 只是其中一种驱动 |
| 8 | **多文档 / 并发协作** | 全局状态 | **决定不留**：`Canvas` 是单文档聚合根，引入多文档需要文档会话层，本阶段无此需求，过早抽象会增加阅读成本 |
| 9 | **运行时插件加载** | 模块加载 | **已落地最小实现**：`src/plugins/loader/` 支持模块解析、manifest 校验、失败隔离与回滚；仍做**信任边界**内的进程内加载，不做热替换、沙箱与依赖版本隔离 |
| 10 | **几何变换矩阵**（旋转、斜切） | 各图形几何模型 | **决定不留**：当前命令集只有平移/等比缩放，引入矩阵会让 `tree`/`show` 的可读性变差；需要时在 `Shape` 增加 `transform` 钩子而非现在预留抽象 |
| 11 | **未保存脏标记 / 文档状态展示** | 树行尾、保存生命周期 | **已由 M5 验证**：`modified-star` 只读 `Canvas` 与保存事件，内容签名对保存基线；不改 `Shape`、不改渲染器。根表头仍无装饰点，若未来要 `svg ... *` 需新增文档级装饰扩展点 |

---

## 2. 过程记录

以下三次讨论都遵循同一节奏：**先用可执行的用例复现分歧 → 对照规范确认预期 → 再改实现**，避免"凭印象改代码"。

### 2.1 讨论一：`canvas` 命令语义矫正（清空 → 保图 resize）

- **发现的问题**：初版把 `canvas <w> <h>` 与 `init` 走同一条"重置文档"路径，执行后原有图形全部消失。对照规范第 3 节命令表，"`canvas` 无参数显示画布尺寸；带参数修改尺寸"，与"`init` 新建空画布"是两种不同语义；即使用户只想扩大视口，也会丢掉整棵树，属于不可接受的数据损失。
- **如何确认**：先写失败用例——`init 800 600` → `create rect r1 0 0 10 10` → `canvas 300 400`，断言 `findShape("r1")` 仍存在、`tree` 首行为 `svg 300x400`。用例在旧实现上失败，坐实了语义错误。
- **修正**：`Canvas` 新增 `resize(width, height)`，只改宽高并广播 `document` 事件，**不触碰根节点**；`CanvasCommand` 改为调用 `resize` 并保持 `isUndoable() = false`（文档类命令清空历史栈）；`init` 则继续走"新根 + 重置尺寸"的 `init()`。
- **保留的取舍**：`resize` 只改视口，不缩放坐标（缩放交给 `scale`），这是两个命令的职责边界；若强行让 resize 等比缩放图形，反而会让"调整画布"变成隐式的几何变换。

### 2.2 讨论二：`scale` 与 `set` 的领域封装（拒绝贫血 setter）

- **发现的问题**：初稿打算在命令类里 `switch (tag)` 后逐个调用 `setX()/setWidth()`，`undo` 再按相反顺序回滚。这既是规范禁止的"按名字分派满天飞"，也是典型的贫血模型：数据在对象里、行为在命令里，且撤销依赖修改顺序，属性一多必然出错。
- **讨论与结论**：把"属性如何落到几何字段"下沉为**类层次内的模板方法**——基类 `applyPatch()` 固定"先样式、后几何"的骨架，子类只实现 `applyGeometry()` / `captureGeometry()`；顺向变更与快照写回都由基类统一，`SetAttributeCommand` 只负责"取快照 → 应用补丁 → 撤销时写回快照"。
- **落地细节**：
  - 引入 `AttributePatch` 作为"绝对覆盖"的值对象，样式键（`fill`/`stroke`/`strokeWidth`）由基类处理，几何键由子类处理；
  - `assertSupported()` 在基类做白名单校验，未知键报领域错误，而不是静默忽略；
  - `ScaleShapeCommand` 的系数约束（必须 > 0）在构造期校验，`Group.scale` 递归到每个子孙，实现"容器与叶子统一"；
  - 白名单（哪些属性能被用户 `set`）留在 `CommandFactory`，因为它属于"用户语言"，不属于领域模型。
- **验证**：`SetAttributeCommand` 与 `ScaleShapeCommand` 先红后绿；对组执行 `set` 只允许样式（组没有几何字段），对叶子执行 `set x` 精确覆盖，撤销后逐字段回到原值。

### 2.3 讨论三：官方错误提示文本的全盘审计与规范化

- **发现的问题**：规范 4.2 给出了 11 类错误的**精确文本**，而实现里混着 `错误：找不到图形：x`、`节点名称已存在`、原生 `ENOENT` 透传等写法，前缀与措辞都不统一；另外"未 `init`/`read` 就执行命令"在实现里根本没有这个概念。
- **审计方式**：全仓扫描 `throw`（共 93 处），逐条对照规范表，列出"已符合 / 需修正 / 缺失"三类；先把 11 条预期写进 `tests/cli/ErrorMessageContract.test.ts`（13 个用例，断言输出末行与规范文本完全一致），确认全部失败（`13 failed`），再动实现。
- **修正内容**：
  - 统一前缀 `error:`；表内文案全部照抄规范（`id already exists:` / `no such shape:` / `no such container:` / `not a container:` / `unknown shape type: … (is the plugin loaded?)` / `cannot ungroup composite shape:` / `cannot group a container into its own descendant:` / `cannot ungroup top-level container:` / `scale factor must be positive` / `cannot read file:` / `cannot write file:`）；
  - 新增文档门禁：`Canvas.hasDocument()` 在 `init`/`load` 时置真，`CliApp` 对除 `init`/`read`/`help`/`exit` 外的命令报 `no document. use 'init' or 'read' first`；
  - `ungroup` 语义定为：叶子抱 `cannot ungroup composite shape`，svg 直接子节点报 `cannot ungroup top-level container`，非根级组正常解散（域层 `Canvas.ungroupContainer` 仍保留通用能力，限制在工厂层做，便于将来插件复用）；
  - 文件 IO 失败由 `ReadCommand` / `SaveCommand` 包装成 `CommandError`，不再向用户抛原生异常。
- **副作用**：旧断言中依赖中文文案的用例同步更新（如 `StructureCli`、`CreateCli`、`ShowCanvasCli`），`help` 文案也借这次机会清理了 `add` / `translate` / `remove` 旧名，只展示规范命令；测试总数从 251 增至 264，仍全绿。

---

## 3. 一致性自查

### 3.1 模块划分自查

**结论：实际目录在 M2 既有结构上新增 M3 的装配层与两个可选插件目录、M4 的 box 目录、M5 的 modified-star 目录与宿主服务文件，没有改动内核目录职责。**

| 方案中的模块 | 实际 | 备注 |
| --- | --- | --- |
| `src/errors/` | ✅ 6 个文件 | `EditorError` 及 5 个子类（Phase 2 新增 `PluginError`） |
| `src/core/` | ✅ 11 个文件 | 含执行期新增的 `AttributePatch`、`DefaultContainerFactory` |
| `src/shapes/` | ✅ 6 个文件 | Rect / Circle / Ellipse / Line / Text / Group |
| `src/visitor/` | ✅ 4 个文件 | 接口 + 3 个实现（`ShapeDetailVisitor` 为实现阶段新增） |
| `src/command/` | ✅ 26 个文件 | Phase 1 的 19 个 + Phase 2 的 `HelpCommand`/`TreeCommand`/`CanvasInfoCommand`/`UndoCommand`/`RedoCommand`/`ExitCommand`/`AttributePatchParser` |
| `src/extension/` | ✅ 21 个文件 | Phase 2 新增：四扩展点接口、请求/上下文、注册表、`AttributeTransaction`、`Plugin`/`PluginContext`；M5 新增 `PluginHost`/`SaveEventBus` |
| `src/plugins/builtin/` | ✅ 32 个文件 | Phase 2 新增：6 个 provider、内建 handler、`BaseShapeProvider`/`BaseCommandHandler`、组合 `Plugin` 与兼容工厂 |
| `src/plugins/loader/` | ✅ 5 个文件 | M3 装配层：manifest、模块加载、安装/回滚、配置解析、默认插件集合 |
| `src/plugins/stats/` | ✅ 4 个文件 | M3 可选命令插件：命令、handler、`Plugin` 入口 + `package.json` |
| `src/plugins/dir/` | ✅ 6 个文件 | M3 可选命令插件：命令、handler、Adapter 端口/实现、`Plugin` 入口 + `package.json` |
| `src/plugins/box/` | ✅ 7 个文件 | M4 复合图形插件：`Box`、provider、decorator、attribute handler、`Plugin`、`index.ts` + `package.json` |
| `src/plugins/modified-star/` | ✅ 4 个文件 | M5 脏标记插件：`ModifiedStarTreeDecorator`、`ModifiedStarPlugin`、`index.ts` + `package.json` |
| `plugins.config.json` | ✅ | M3 配置装配文件，当前列出 stats/dir/box/modified-star 四个可选插件 |
| `src/cli/` | ✅ 6 个文件 | `OutputWriter` 已迁至 `src/io/`；`CommandFactory` 变为注册表兼容适配器 |
| `src/parser/` | ✅ 7 个文件 | 手写 tokenizer + 解析 + 读取；`DefaultSvgElementFactory` 变为 `ShapeRegistry` 适配器 |
| `src/io/` | ✅ 4 个文件 | `TextFileStore`、`TextFileWriter`、`OutputWriter`、`EchoSilencer`（Phase 2 端口） |
| `src/index.ts` | ✅ | 组合根 |

执行期新增的类都落在**既有目录或 Phase 2 明确新增的 `src/extension/`、`src/plugins/builtin/`** 内，属于"按职责归位"。

### 3.2 依赖方向自查

抽样检查（文件名均相对 `src/`）：

| 抽样文件 | 实际 import | 结论 |
| --- | --- | --- |
| `core/Canvas.ts` | `CanvasEvent`、`CanvasSubject`、`CommandError`、`Container`、`AttributePatch`(type)、`ContainerFactory`(type)、`Shape`(type) | 只依赖 `core` 内部与 `errors`；**无** `cli`/`command`/`shapes` 具体类 |
| `core/Shape.ts` | `CommandError`、`SvgAttributes`、`AttributePatch`(type)、`Container`(type)、`ShapeStyle`(type)、`ShapeVisitor`(type) | 同上；对 `visitor` 仅类型依赖（模式固有） |
| `shapes/Group.ts` | `core/Container`、`core/ShapeStyle`、`ShapeVisitor`(type) | 只向下依赖领域 |
| `command/ShowCommand.ts` | `visitor/ShapeDetailVisitor`、`BaseCommand`、`CommandError`、`io/OutputWriter`(type)、`core/Shape`(type) | **不**依赖 `cli` 具体类 |
| `command/UndoCommand.ts` | `CommandManager`(type)、`io/EchoSilencer`(type)、`io/OutputWriter`(type) | 不再依赖 `cli/ConsoleEchoObserver`，回显抑制走端口 |
| `extension/CommandHandler.ts` | `CommandInvocation`、`CommandContext`(type)、`CommandRequest`(type) | 内核接口不 import `cli`/`plugins` |
| `plugins/builtin/commands/CreateCommandHandler.ts` | `extension/*`、`command/AddShapeCommand`、`parser/SvgParseError`、`io` 端口 | 插件依赖公开扩展点与领域抽象 |
| `plugins/loader/DefaultPlugins.ts` | `PluginInstaller`、`PluginConfigLoader`、`PluginContext`、`errors` | 装配层；只被 `src/index.ts` import，不被内核 import |
| `plugins/stats/StatsPlugin.ts` | `extension/Plugin`、`StatsCommandHandler` | 可选插件包；内核与加载器都不 import 它 |
| `plugins/dir/DirPlugin.ts` | `extension/Plugin`、`DirCommandHandler`、`NodeDirectoryReader` | 可选插件包；内核与加载器都不 import 它 |
| `extension/PluginHost.ts` | `core/Canvas`(type) | 只定义宿主服务端口；不 import `cli`/`plugins`/具体命令 |
| `plugins/modified-star/ModifiedStarTreeDecorator.ts` | `core/Canvas`(type)、`CanvasEvent`(type)、`CanvasObserver`(type)、`Container`、`Shape`(type)、`extension/TreeDecorator`(type) | 只读画布与形状签名；不 import `box`、`CommandManager`、`cli` |
| `plugins/modified-star/ModifiedStarPlugin.ts` | `extension/Plugin`(type)、`PluginContext`(type)、`ModifiedStarTreeDecorator` | 可选插件包；只注册 decorator，不直接 import 组合根 |
| `cli/CommandFactory.ts` | `command/*`、`extension/*`、`plugins/builtin/*`、`parser`/`io` 类型、`errors` | 兼容装配适配器；`CliApp` 只依赖 `CommandResolver` |

全仓检索确认：

- `from "../cli/…"` 只出现在 `src/index.ts`（组合根）；
- `src/extension/` 中**没有**指向 `cli/` 或 `plugins/` 的 import；
- `src/plugins/builtin/` 中**没有**指向 `cli/` 或 `src/index.ts` 的 import；
- `src/plugins/loader/` 只依赖 `extension` 接口与自身模块，**不** import `stats`/`dir`/`box`/`modified-star`；`src/cli/`、`src/core/`、`src/command/` 也不 import 这些插件目录；
- `core/`、`shapes/`、`visitor/`、`parser/`、`io/` 中**没有任何**指向 `cli/` 或 `command/` 的 import。

**结论：内核无运行时反向依赖。**仅存 1.4 表中登记的装配/类型例外（`ShapeVisitor` 接口、`DefaultContainerFactory`、两个兼容适配器），均不把插件具体实现泄漏进内核；M3 的 `stats`/`dir`、M4 的 `box` 与 M5 的 `modified-star` 只由 `src/index.ts` 通过配置/默认集合间接加载。`PluginHost` 只是 `src/extension/` 内的端口，`ModifiedStarTreeDecorator` 不知道保存命令、undo 栈或 CLI 的存在。

### 3.3 修订记录

| 版本 | 变更 |
| --- | --- |
| v1.0 | 初版架构方案（8 模块划分、Command/Composite/Visitor/Observer 草稿） |
| v1.1 | CLI 规范化：`create` 位置参数与 `in` 子句、`move`、`delete`、`addto`、`front/back`、`show`、`canvas` 无参显示；`set` 白名单；帮助菜单清理旧名 |
| v1.2 | 错误文案按规范 4.2 全盘审计与统一（`error:` 前缀、文档门禁、IO 错误包装） |
| v1.3 | 按课程规范 1.2/2.1 重写本文档为四大章节；补充 PlantUML 组件图、Template Method 与两处名字分派的说明；**将 `OutputWriter` 接口从 `src/cli/` 迁至 `src/io/`**，消除命令层对 CLI 包的唯一反向依赖 |
| v2.0 | Phase 2 里程碑 2：新增四个扩展点与注册表、六图形/命令迁移、`AttributeTransaction`、`TreeDecorator`、兼容适配器、`EchoSilencer` 端口、40 套件/289 用例与 `docs/metrics` |
| v2.1 | Phase 2 里程碑 3：新增 `src/plugins/loader/` 配置装配、manifest 校验与失败回滚，接入 `stats`/`dir` 可选插件，未知命令先于文档门禁，47 套件/339 用例与 `phase2-m3` 度量 |
| v2.2 | Phase 2 里程碑 4：新增 `src/plugins/box/` 复合图形插件，接入 ShapeProvider/TreeDecorator/AttributeHandler 三个扩展点，覆盖创建、`[box]` 树标记、属性联动与事务回滚、保存读回与禁用降级，52 套件/365 用例与 `phase2-m4` 度量 |
| v2.3（本版） | Phase 2 里程碑 5：新增 `PluginHost`/`SaveEventBus` 宿主服务与 `src/plugins/modified-star/` 脏标记插件；以内容签名对比保存基线，祖先传播、undo 回到保存点即清除；与 `[box]` 装饰器按注册顺序共存；补 VSCode SVG 扩展 A.1–A.3 说明与截图；53 套件/375 用例与 `phase2-m5` 度量 |

---

## 4. 质量保证手段

### 4.1 坚持 TDD：红 → 绿 → 重构

每个功能都先写会失败的测试，再写刚好通过的最小实现，最后在既有测试保护下重构（例如把 `OutputWriter` 迁到 `io/` 时，264 例测试原样通过；Phase 2 迁移六图形与全部命令时，Phase 1 的 264 例也零改动通过）：

| 阶段 | 新增用例 | 累计 |
| --- | --- | --- |
| core 领域层（Shape/Container/Canvas） | 53 | 53 |
| Save / Read / Tree（Visitor、Parser、Reader） | 24 | 77 |
| Command 层（CommandManager、HistoryStack、7 个命令） | 55 | 132 |
| CLI 层（解析、工厂、REPL 驱动、回显） | 42 | 174 |
| scale / set 领域封装 | 31 | 205 |
| CLI 规范化（create 位置参数、in、addto、front/back、show、canvas 无参） | 46 | 251 |
| 错误文案契约、help 清理与 delete 命令 | 13 | 264 |
| Phase 2 四扩展点、注册/禁用、事务回滚、CLI golden | 25 | 289 |
| Phase 2 M3 配置装配、stats/dir、加载失败/回滚/双装配一致性 | 50 | 339 |
| Phase 2 M4 box 创建/树标记/属性联动/事务回滚/保存读回/禁用降级 | 26 | 365 |
| Phase 2 M5 modified-star 内容基线/保存/undo/祖先传播/共存/CLI 集成 | 10 | **375** |

### 4.2 测试规模与分层

- 当前 **53 个测试套件、375 个测试用例 100% 绿色 PASS**（`npm test`），其中 Phase 1 的 32 套件 / 264 例、M2 的 40 套件 / 289 例、M3 的 47 套件 / 339 例与 M4 的 52 套件 / 365 例原样保留。
- 分层覆盖：
  - **领域单测**：`tests/core/`、`tests/shapes/` 验证组合、父子指针、几何缩放、事件广播；
  - **命令单测**：每个命令的"执行 + 撤销 + 重做"三态，以及 `CommandManager` 的栈深度、文档类命令清栈；
  - **访客/解析单测**：`tree` 文本、`save` 的 SVG 逐行 golden 断言、缺 id 自动补全与警告、非法 XML 报错；
  - **扩展点单测**：`tests/extension/` 覆盖 `ShapeRegistry`/`CommandRegistry`/`TreeDecoratorRegistry`/`AttributeHandlerRegistry` 的注册、别名、优先级、重复注册与缺省行为；
  - **事务契约**：`tests/command/SetAttributeHandler.test.ts` 与 `AttributeTransaction.test.ts` 覆盖一次 set 单事件、部分失败回滚、失败不入栈、undo/redo；
  - **CLI 集成**：`CliHarness` 用 `FakeLineReader` / `FakeOutputWriter` / `FakeTextFileStore` / `FakeTextFileWriter` 驱动真实 `CliApp.executeLine()`，端到端验证完整命令序列；`tests/cli/CliGolden.test.ts` 用固定 transcript 锁定逐字节输出。
- 覆盖率口径：全部 20 个规范命令均有测试覆盖，主要编辑命令（`create`/`move`/`scale`/`set`/`group`/`ungroup`/`addto`/`front`/`back`/`save`/`read`）在 `CliHarness` 上有端到端用例；`ErrorMessageContract` 逐条断言 11 类错误的精确文案。

### 4.3 静态类型保障

- `npx tsc --noEmit` 结果为 **0 errors**；`tsconfig.json` 开启 `strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`isolatedModules`。
- 命令与领域之间全部通过接口类型协作（`ContainerFactory`、`OutputWriter`、`TextFileStore`、`TextFileWriter`、`EchoSilencer`）；扩展点通过 `ShapeRegistry`、`CommandRegistry`、`TreeDecoratorRegistry`、`AttributeHandlerRegistry` 的接口协作，测试替身不需要 `any`。M5 的 `PluginHost` 只暴露 `Canvas` 与 `SaveEventSource` 两个只读端口，插件不依赖 `CommandManager` 或 `SaveCommand` 具体类。

### 4.4 自动化集成与契约测试

- `tests/helpers/CliHarness.ts` 统一装配"画布 + 命令工厂 + REPL + 内存输出"，所有 CLI 用例共享同一套装配逻辑，避免每个用例重复搭建。
- `tests/cli/ErrorMessageContract.test.ts` 是"文档 ↔ 实现"的契约：规范表改一行，测试就会红。
- 解析器用 `FakeTextFileStore` 提供固定 SVG 文本，断言"缺 id 自动命名 `shape-1…shape-N` + 逐条 warning"。

### 4.5 人工冒烟复核

最终交付前用真实 REPL 跑通了 `help → init → create → move → scale → set → group → tree → save → read → delete → undo → redo → exit` 的完整会话，并确认：

- `save` 产物是合法 SVG（浏览器可直接打开）；
- `read` 读回后 `tree` 结构与保存前一致；
- 非法输入只打印 `error:` 行，会话继续且文档状态不变；
- `create` 后 `tree` 出现 `*`，`save out.svg` 后 `*` 消失，`set` 后再出现、`undo` 后回到保存点即清除，且 `[box]` 与 `*` 同时显示；
- Phase 2 迁移完成后，用同一 transcript 对 `final` 与当前工作区做逐字节比较，结果一致（`tests/cli/CliGolden.test.ts` 固化该结果）。

### 4.6 结论

功能完整性由"规范命令表 × 用例覆盖"交叉保证：20 个规范命令全部有测试覆盖（命令级单测或 `CliHarness` 集成用例），11 类错误文案全部有契约断言；M3 覆盖 `stats`/`dir` 的格式与边界、插件 manifest/加载失败/回滚、配置禁用后的 help 与分发收敛、代码/配置装配逐字节一致；M4 覆盖 box 创建与嵌套、`[box]` 树标记、属性联动、单事件单 undo、非法尺寸回滚、必要子部件保护、保存读回稳定与禁用插件降级；M5 覆盖未保存 `*` 的创建/保存清除/再次编辑/undo 回保存点、祖先传播、子节点增删与排序、画布尺寸变化、`read` 重置基线、与 `[box]` 共存顺序以及无宿主时的安全降级。代码质量由 TDD 用例、严格 TypeScript 编译、依赖方向自查与可复现度量共同保证。当前基线为**53 套件 / 375 例全绿、0 类型错误**，Phase 1 的 32 套件 / 264 例、M2 的 40 套件 / 289 例、M3 的 47 套件 / 339 例与 M4 的 52 套件 / 365 例在其中原样保留。

### 4.7 可复现度量

- `npm run metrics` 使用 `scripts/metrics.ts` 读取 `final` 标签与当前工作区，按 kernel / assembly / plugin / tests / scripts / docs / other 分类统计文件数、行数、函数数与圈复杂度。
- 排除 `vscode-svg-ext/`、`node_modules/`、`docs/images/`、`docs/metrics/`、`.baseline/`、`package-lock.json`，只统计 `.ts/.js/.json/.md`。
- 产物：[`docs/metrics/phase2-m5.md`](../docs/metrics/phase2-m5.md) 与 [`phase2-m5.json`](../docs/metrics/phase2-m5.json)；报告同时列出新增/删除/修改文件与复杂度最高的函数，便于判断重构是否把复杂度从内核转移到了插件。M2/M3/M4 的历史产物 [`phase2-m2.md`](../docs/metrics/phase2-m2.md)、[`phase2-m3.md`](../docs/metrics/phase2-m3.md)、[`phase2-m4.md`](../docs/metrics/phase2-m4.md) 保留不覆盖。
