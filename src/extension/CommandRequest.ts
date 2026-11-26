import type { Command } from "../command/Command";

/** handler 产出的执行请求：决定是否进入 undo 栈，以及是否结束会话。 */
export interface CommandRequest {
  readonly command: Command;
  readonly execution: "managed" | "direct";
  readonly endsSession: boolean;
}
