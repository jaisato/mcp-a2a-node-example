import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createMcpClient, extractToolText } from "../src/mcp/client.js";

let client;
before(async () => { client = await createMcpClient(); });
after(async () => { await client?.close(); });

for (const tool of ["sum", "multiply"]) {
  test(`${tool}: valid finite operands`, async () => {
    const response = await client.callTool(tool, { a: -2.5, b: 4 });
    assert.equal(JSON.parse(extractToolText(response)).result, tool === "sum" ? 1.5 : -10);
  });
  for (const [name, value] of [["null", null], ["boolean", true], ["blank", ""], ["numeric string", "3"], ["array", []], ["object", {}]]) {
    test(`${tool}: rejects ${name}`, async () => {
      await assert.rejects(client.callTool(tool, { a: value, b: 2 }));
    });
  }
  test(`${tool}: rejects missing operand`, async () => {
    await assert.rejects(client.callTool(tool, { a: 2 }));
  });
  test(`${tool}: rejects arithmetic overflow`, async () => {
    await assert.rejects(client.callTool(tool, { a: Number.MAX_VALUE, b: Number.MAX_VALUE }));
  });
}
