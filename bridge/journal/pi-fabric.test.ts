// pi-fabric (code mode) runs every tool through one `fabric_exec` call whose input is a TypeScript
// program and whose result records the calls the program made in `details.audits` (pi-fabric 0.151,
// read off a real session 2026-12-20). Chat used to draw each as "fabric_exec" plus the code.

import { describe, expect, test } from "bun:test";

import { parsePiTranscript } from "./pi.ts";

const row = (id: string, message: Record<string, unknown>) =>
  JSON.stringify({ type: "message", id, parentId: "p0", timestamp: "2026-12-20T10:00:00.000Z", message });

const call = (display: unknown) =>
  row("a", {
    role: "assistant",
    content: [{ type: "toolCall", id: "c1", name: "fabric_exec", arguments: { code: "const r = await pi.read('/x');", display } }],
  });

const PATCH = "--- a/x.ts\n+++ b/x.ts\n@@ -1,1 +1,1 @@\n-old\n+new\n";
const result = row("b", {
  role: "toolResult",
  toolCallId: "c1",
  toolName: "fabric_exec",
  content: [{ type: "text", text: "done" }],
  details: {
    success: true,
    audits: [
      { ref: "native.load", tool: "load", success: true, args: {}, result: {} },
      { ref: "pi.read", nestedToolCallId: "n1", tool: "read", success: true, args: { path: "/x.ts", offset: 1, limit: 5 }, result: "old" },
      { ref: "pi.edit", tool: "edit", success: true, args: { path: "/x.ts", edits: [] }, result: { ok: true, output: "Edited", details: { patch: PATCH } } },
      { ref: "pi.bash", tool: "bash", success: false, args: { command: "false" }, result: { ok: false, output: "Command exited with code 1" } },
    ],
  },
});

describe("pi-fabric fabric_exec", () => {
  test("names the call by its display and draws the script's calls as cards", () => {
    const [turn] = parsePiTranscript([call({ name: "Fix the parser" }), result].join("\n"));
    const tools = turn!.parts.flatMap((p) => (p.kind === "tool" ? [p] : []));
    expect(tools.map((p) => [p.name, p.summary])).toEqual([
      ["fabric_exec", "Fix the parser"],
      ["read", "/x.ts"],
      ["edit", "/x.ts"],
      ["bash", "false"],
    ]);
    expect(tools[1]!.id).toBe("n1");
    expect(tools[1]!.call).toEqual({ kind: "read", path: "/x.ts", range: [1, 5] });
    expect(tools[2]!.call).toMatchObject({ kind: "edit", added: 1, removed: 1 });
    expect(tools[3]!.result?.isError).toBe(true);
    expect(tools[3]!.call).toMatchObject({ kind: "execute", exitCode: 1 });
  });

  test("reads a string display, JSON or plain, and falls back to the code", () => {
    const title = (d: unknown) => (parsePiTranscript(call(d))[0]!.parts[0] as { summary: string }).summary;
    expect(title('{"name":"Probe"}')).toBe("Probe");
    expect(title("Plain title")).toBe("Plain title");
    expect(title({ description: "Only a description" })).toBe("Only a description");
    expect(title(undefined)).toBe("const r = await pi.read('/x');");
  });
});
