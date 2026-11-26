import { EditorError } from "./EditorError";

/** 插件注册/装配阶段的失败：重复注册、清单不匹配等。 */
export class PluginError extends EditorError {}
