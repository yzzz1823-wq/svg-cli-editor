import type { CommandInvocation } from "../extension/CommandInvocation";

/**
 * Phase 1 的公开名称；命令扩展点统一使用 `CommandInvocation`。
 * 保留别名，避免既有测试与 CliParser 调用方被迫改名。
 */
export type ParsedInvocation = CommandInvocation;
