import { createWorkerAgent } from "./a2a/worker-agent.js";
import { sendTaskToWorker } from "./a2a/orchestrator-agent.js";

async function run() {
  const worker = createWorkerAgent({
    agentId: "agent.worker.mcp",
    port: 7071,
  });

  await worker.start();
  console.log("\\n=== Demo MCP + A2A (Node) ===");
  console.log(`Worker A2A disponible en http://127.0.0.1:${worker.port}/a2a/message\\n`);

  try {
    const scenarios = [
      { task: "math.add", input: { a: 7, b: 35 } },
      { task: "math.multiply", input: { a: 6, b: 9 } },
      { task: "time.now", input: {} },
    ];

    for (const scenario of scenarios) {
      const { requestMessage, responseMessage, aiNarrative } = await sendTaskToWorker({
        task: scenario.task,
        input: scenario.input,
        workerUrl: "http://127.0.0.1:7071/a2a/message",
      });

      console.log(`--- Escenario: ${scenario.task} ---`);
      console.log("A2A request:", JSON.stringify(requestMessage, null, 2));
      console.log("A2A response:", JSON.stringify(responseMessage, null, 2));
      console.log("Narrativa IA:");
      console.log(aiNarrative);
      console.log();
    }
  } finally {
    await worker.stop();
    console.log("Demo finalizada. Worker detenido.");
  }
}

run().catch((error) => {
  console.error("Fallo en demo:", error);
  process.exit(1);
});
