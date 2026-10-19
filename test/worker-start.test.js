import assert from "node:assert/strict";
import net from "node:net";
import test from "node:test";
import { createWorkerAgent } from "../src/a2a/worker-agent.js";

test("start rejects a busy port and can retry after it is released", { timeout: 5000 }, async (t) => {
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(0, "127.0.0.1", resolve));
  const port = blocker.address().port;
  const worker = createWorkerAgent({ port });
  t.after(async () => {
    try {
      await worker.stop();
    } finally {
      if (blocker.listening) await new Promise((resolve) => blocker.close(resolve));
    }
  });

  await assert.rejects(worker.start(), { code: "EADDRINUSE" });
  await new Promise((resolve) => blocker.close(resolve));
  await worker.start();
  await assert.rejects(worker.start(), /iniciado/);
  await worker.stop();
  await worker.stop();
});
