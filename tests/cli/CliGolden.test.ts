import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCliHarness } from "../helpers/CliHarness";

const COMMANDS = [
  "create rect r1 10 20 30 40 red",
  "create circle c1 50 60 10 blue",
  'create text t1 5 6 "Hi"',
  "create g g1",
  "addto g1 r1",
  "tree",
  "show t1",
  "set r1 fill=#fff",
  "set r1 x 1",
  "move r1 2 3",
  "scale r1 2",
  "front r1",
  "back r1",
  "group g2 c1 t1",
  "ungroup g2",
  "delete g2",
  "undo",
  "redo",
  "save out.svg",
  "add circle c2 cx=1 cy=2 radius=3 fill=green",
  "add hexagon h1",
  "create hexagon h2",
  "set r1 foo bar",
  "delete missing",
  "help",
  "exit",
] as const;

describe("CLI 黄金 transcript", () => {
  it("代表性命令序列的逐行输出与 Phase 1 完全一致", () => {
    const expected = JSON.parse(
      readFileSync(join(__dirname, "..", "fixtures", "cli-golden.json"), "utf8"),
    ) as string[];
    const harness = createCliHarness();

    for (const line of COMMANDS) {
      const keepGoing = harness.app.executeLine(line);
      if (!keepGoing) {
        break;
      }
    }

    expect(harness.output.linesWritten()).toEqual(expected);
  });
});
