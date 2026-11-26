# ADR-0007：`modified-star` 的脏语义、祖先传播与保存事件

- 状态：已采纳（Phase 2 里程碑 5）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 5、7 节、`src/plugins/modified-star/`、`src/extension/PluginHost.ts`、ADR-0003

## 背景

规范要求树中未保存修改的形状带 `*`，且该标签必须由插件提供，不能把 dirty 布尔值写进 `Shape`、
不能为它改 `TreeRenderVisitor`，也不能让 Phase 1 的无标签 `tree` 输出发生变化。同时：

- 保存命令目前只调用 `TextFileWriter.writeText`，没有“保存成功”广播；
- undo 可能把文档改回保存点，此时星号必须消失；
- 新节点、祖先容器、画布尺寸变化、`read`/`init` 换文档都需要有明确行为；
- 代码装配与配置装配都要能激活同一个插件，不能出现只对其中一种装配有效的宿主对象。

因此本 ADR 需要决定三件事：脏的判定依据、祖先如何传播、保存事件从哪里来。

## 决策

### 1. 以“内容签名 vs 最近保存基线”判定脏

`ModifiedStarTreeDecorator` 在实例字段中保存 `Map<shapeName, signature>` 与保存时的画布宽高。
每次 `decorate(shape)` 重新计算 `signature(shape)` 并与基线比较；不同即返回 `"*"`，相同返回 `null`。

签名是稳定 JSON，包含：

- `tag`；
- `captureState()`（`fill`/`stroke`/`strokeWidth` 与几何状态）；
- 按属性名排序后的 `getAttributes()`；
- 父节点名字；
- 在父容器中的 `siblingIndex`；
- 容器直接子节点名字数组（非容器为 `null`）。

选择内容而非“编辑命令计数器”，原因：

- undo/redo 不需要特殊分支。只要内容回到保存点，签名自然相等，星号消失；`undo` 到保存点后再
  `redo`，签名再次不同，星号重新出现。
- 无操作或失败的命令不会误标脏；例如 `scale` 到相同尺寸、被拒绝的非法属性写入都不会改变签名。
- 保存是“当前内容的快照”，不是“清空一个计数器”，语义与用户看到的文档一致。

基线只在三处捕获：

1. 装饰器构造时（刚 `init`/`read` 的文档视为已保存）；
2. 宿主 `SaveEventSource` 发出保存成功事件时；
3. `Canvas` 的 `document` 事件中检测到根对象身份变化（`init`/`read`/`load`）。

`resize` 也发 `document` 事件，但根对象不变，因此**不会**重置基线；宽高与基线不同时所有形状都显示 `*`。
保存成功后宽高一并写入基线，星号清除。

### 2. 后代脏则所有祖先都脏

`isDirty(shape)` 先比较自身签名，再对 `Container` 的直接子节点递归；任一后代脏即返回 `true`。
因此 `group`/`box` 内的 `rect` 被修改时，`rect`、所在容器、直到根下的顶层容器都会显示 `*`。

不采用“只标直接父节点”的理由：树是折叠展示的，若只标父节点，用户展开后仍能看出未保存位置，
但折叠状态下看不到更深层变化；全祖先传播与“这个分支有未保存内容”的直觉一致。根对象本身不参与渲染，
所以传播止于顶层形状。

新节点没有基线条目，`baseline.get(name) === undefined` 与签名不相等，首次渲染即为脏；删除子节点会改变
容器的 `children` 签名，容器变脏。重排（`front`/`back`）改变 `siblingIndex` 或 `children` 顺序，同样变脏。

### 3. 保存事件由组合根通过宿主端口广播

新增 `src/extension/PluginHost.ts`：

- `SaveEventSource.subscribe(listener): () => void`，返回取消订阅函数；
- `PluginHost { canvas, saveEvents }`；
- `SaveEventBus implements SaveEventSource`，用 `Set` 保存监听者，`publish()` 遍历快照，避免监听者
  在回调中退订导致迭代异常。

`PluginContext.host` 是可选字段。组合根的顺序改为：

1. `new Canvas(...)`；
2. `new SaveEventBus()`；
3. `createPluginContext({ canvas, saveEvents })`；
4. 激活内建插件、配置/默认可选插件；
5. 包装真实 `TextFileWriter`：`writeFileSync` 成功后才 `saveEvents.publish()`。

这样“保存成功”只有一个事实来源，插件不需要知道 `SaveCommand`、`CommandManager` 或 CLI 的存在；
配置装配拿到的也是同一个宿主上下文。写文件抛错时不会 `publish()`，星号保留。

没有宿主的旧测试/内建字面上下文仍可激活插件：`host` 缺失时装饰器退化为永远返回 `null`，
注册与清单校验仍正常。这样 `PluginContext` 的四个注册表字段保持不变，避免为测试引入强制依赖。

### 4. 展示与共存

- 只装饰 `getParent() !== null` 的形状；`tree` 表头 `svg WxH` 不是 `Shape`，没有装饰点。
- 注册顺序决定拼接顺序：默认/配置装配中 `box` 先于 `modified-star`，因此同一行显示 `[box] *`；
  两个插件互不 import、互不感知。
- 规范中的 `(box)` 是示意写法；M4 的 ADR-0006 已明确采用 `[box]`，M5 不改动该已验收行为。

### 5. 生命周期

`ModifiedStarPlugin.activate` 先 `register`，成功后再 `start()`；`start()` 才挂 `CanvasObserver` 与保存订阅。
`TreeDecoratorRegistry.unregister` 会调用可选的 `decorator.dispose?.()`，`dispose()` 解除画布观察、
清空保存订阅并复位 `started`。因此安装完成后的 manifest 校验失败触发回滚时，不会残留监听器。
`start()` 重复调用是幂等的。

## 后果

- 领域模型、`TreeRenderVisitor`、`TreeDecorator` 接口均未改；新增的是 `src/extension/` 的宿主端口与
  可选上下文字段，复杂度集中在插件内。
- 保存语义清晰：只有成功写入文件才清除星号；失败保存、只读预览、未执行的命令都不清除。
- undo/redo 天然正确，不需要让命令层发布“编辑事件”或维护脏计数。
- `read`/`init` 后文档被视为已保存，星号清空；外部直接改文件不会被感知，这是当前会话模型的边界。
- 根表头无法显示 `*`；若未来需要，应新增文档级装饰点，而不是修改 `TreeDecorator` 让它返回整行。
- 以形状名为键依赖画布内名字唯一；`Canvas` 已拒绝重名，若未来允许重命名，需要在改名时迁移基线。

## 备选方案

- **编辑命令计数器 / 全局 dirty 布尔**：undo 回到保存点难以判断，失败命令也会误标；拒绝。
- **在 `Shape` 上放 `dirty` 字段**：污染领域模型，可能被序列化带出，且保存命令要遍历清标记；拒绝。
- **让 `SaveCommand` 直接持有插件或调用插件回调**：插件反向依赖命令层，配置装配难以复用；拒绝。
- **装饰器自己包装 `TextFileWriter`**：同一 writer 可能被多个消费者包装，保存成功定义分散；拒绝。
- **只标直接父节点**：折叠树中深层修改不可见；拒绝。
- **为根表头改渲染器**：违反“新增标签不改渲染器”，且根不是 `Shape`；拒绝。

## 验证

`tests/plugins/modified-star/ModifiedStarTreeDecorator.test.ts`（10 例）覆盖：

- 无画布/无宿主时静默、不抛错；
- 新建节点显示 `*`，保存后清除；
- 编辑 → 保存 → 再编辑 → undo 到保存点清除，再 undo/redo 的分支；
- 后代变脏时祖先显示 `*`，undo 后全部清除；
- 增加/删除子节点使容器变脏；
- `resize` 使所有形状变脏，保存后清除；
- `read` 换文档重置基线，之后新节点才显示 `*`；
- 与 `box` 装饰器共存时精确树文本为 `[box] *`；
- CLI 集成：`create` 后 `tree` 有 `*`，`save out.svg` 后消失，`set` 后重现，`undo` 后清除。

`tests/plugins/box/BoxTreeDecorator.test.ts` 断言 `[box] *` 的注册顺序；`npm test` 当前为
53 套件 / 375 例全绿，`npx tsc --noEmit` 为 0 错误。
