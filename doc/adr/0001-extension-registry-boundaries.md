# ADR-0001：扩展点、注册表与默认插件的边界

- 状态：已采纳（Phase 2 里程碑 2）
- 日期：2026-11-26
- 相关：`phase_cli_2.md` 第 1 节、`doc/README.md` 的 Phase 2 增量

## 背景

Phase 1 的 `src/cli/CommandFactory.ts` 用 `switch (verb)` 分发命令，并用 `switch (type)` 创建图形；
`src/parser/DefaultSvgElementFactory.ts` 用 `switch (tag)` 读回 SVG。两处都是按名字分派，新增图形或命令必须改内核。
Phase 2 要求四个扩展点（`ShapeProvider`、`Command` 注册表、`TreeDecorator`、`AttributeHandler`），并规定：

- 接口位于内核侧，内核只依赖接口；
- 插件可以依赖内核公开的领域抽象，不得依赖内部实现或宿主装配；
- 禁用可选插件时，默认装配仍提供 Phase 1 的六种图形与全部命令，输出不变。

## 决策

1. 在 `src/extension/` 定义四组接口与请求/上下文值对象。该目录**不** import `src/cli` 或 `src/plugins`。
2. 用 `ShapeRegistry`、`CommandRegistry`、`TreeDecoratorRegistry`、`AttributeHandlerRegistry` 承担注册与解析；
   重复注册立即抛 `PluginError("duplicate registration: <category>/<name>")`。
3. 内建实现放在 `src/plugins/builtin/`，由 `BuiltinShapePlugin` / `BuiltinCommandPlugin` 显式激活；
   空注册表就是空能力，不隐式注入内建项。
4. 组合根 `src/index.ts` 创建四个注册表、激活内建插件，再把同一组注册表注入 `CommandFactory` 与 `CliApp`。
5. 兼容适配：
   - `src/cli/CommandFactory.ts` 保留旧构造签名与 `create(invocation): Command`，内部委托 `CommandRegistry`；
   - `src/parser/DefaultSvgElementFactory.ts` 保留 `SvgElementFactory.create(...)`，内部委托 `ShapeRegistry`。
   两者属于装配适配器，允许依赖 `src/plugins/builtin/`；`CliApp` 与 `SvgParser` 不依赖适配器内部。
6. `ShapeRegistry` 同时实现 `SvgElementFactory`，使 `SvgParser` 只依赖原接口；`finalizeRead(shape)` 是可选钩子，
   供后续 `box` 在读回后校验必备子部件，无需改解析器。

## 后果

- 内核中不再有 `switch (verb)`、`switch (type)`、`switch (tag)`；新增图形/命令只需新增 provider/handler 并注册。
- `CommandFactory` 的复杂度从 162 降到 12（见 `docs/metrics/phase2-m2.md`），逻辑移入可独立测试的 handler/provider。
- 默认装配仍由组合根显式选择；测试可以直接构造空注册表验证“未加载插件时不可用”。
- 代价：注册表是运行时查找，编译期无法穷举所有名字；通过注册表单元测试、`help` 聚合测试与 golden transcript 弥补。
- 本阶段不实现 `plugins.config.json` 加载器；`Plugin`/`PluginContext` 只是后续加载器的装配缝。

## 备选方案

- **保留 switch，仅抽接口**：无法满足“内核不按名字枚举”，且新增图形仍要改内核，拒绝。
- **只做配置文件加载器**：本阶段没有插件清单与失败回滚契约，先把注册表和默认插件跑通，加载器后置。
- **让 `CliApp` 直接依赖 `CommandRegistry`**：会扩大驱动层对注册表实现的依赖；改为依赖最小接口 `CommandResolver`。

## 验证

- `tests/extension/ShapeRegistry.test.ts`、`CommandRegistry.test.ts`、`TreeDecoratorRegistry.test.ts`、
  `AttributeHandlerRegistry.test.ts` 覆盖注册/别名/优先级/重复注册/缺省行为。
- `tests/plugins/DisabledExtensions.test.ts` 验证空注册表不等于默认内建能力。
- Phase 1 的 32 套件 / 264 用例原样通过；`tests/cli/CliGolden.test.ts` 锁定输出逐字节不变。
