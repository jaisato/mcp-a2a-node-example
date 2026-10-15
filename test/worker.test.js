import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createWorkerAgent } from "../src/a2a/worker-agent.js";
import { createTaskRequest } from "../src/a2a/protocol.js";

const worker = createWorkerAgent({ port: 0 });
before(() => worker.start());
after(() => worker.stop());

async function request(task, input) {
  const message = createTaskRequest({ from: "test", to: worker.agentId, task, input });
  const response = await fetch(`http://127.0.0.1:${worker.port}/a2a/message`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(message),
  });
  return { status: response.status, body: await response.json(), message };
}

for (const task of ["math.add", "math.multiply"]) {
  test(`${task}: valid request uses real MCP server`, async () => {
    const { status, body, message } = await request(task, { a: 6, b: 7 });
    assert.equal(status, 200);
    assert.equal(body.correlationId, message.messageId);
    assert.equal(body.payload.result.raw.result, task === "math.add" ? 13 : 42);
  });
  for (const [name, input] of [["null", { a: null, b: 7 }], ["boolean", { a: true, b: 7 }], ["blank", { a: "", b: 7 }], ["string", { a: "6", b: 7 }], ["missing", { b: 7 }], ["overflow", { a: Number.MAX_VALUE, b: Number.MAX_VALUE }]]) {
    test(`${task}: ${name} is an A2A task error`, async () => {
      const { status, body, message } = await request(task, input);
      assert.equal(status, 500);
      assert.equal(body.type, "task.error");
      assert.equal(body.correlationId, message.messageId);
    });
  }
}
test("time.now still returns an ISO timestamp", async () => {
  const { status, body } = await request("time.now", {});
  assert.equal(status, 200);
  assert.ok(Number.isFinite(Date.parse(body.payload.result.raw.now)));
});
