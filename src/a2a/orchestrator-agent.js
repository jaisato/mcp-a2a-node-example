import { narrateAgentResult } from "../ai/llm.js";
import { createTaskRequest, validateA2AMessage } from "./protocol.js";

export async function sendTaskToWorker({
  task,
  input,
  workerUrl,
  orchestratorId = "agent.orchestrator",
  workerId = "agent.worker.mcp",
}) {
  const requestMessage = createTaskRequest({
    from: orchestratorId,
    to: workerId,
    task,
    input,
  });

  const httpResponse = await fetch(workerUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(requestMessage),
  });

  const responseJson = await httpResponse.json();
  const responseMessage = validateA2AMessage(responseJson);

  if (responseMessage.type === "task.error") {
    throw new Error(
      `Worker devolvio error A2A: ${responseMessage.payload?.error?.message || "desconocido"}`,
    );
  }

  const aiNarrative = await narrateAgentResult({
    task,
    input,
    rawResult: responseMessage.payload.result,
    workerAgentId: responseMessage.from,
  });

  return {
    requestMessage,
    responseMessage,
    aiNarrative,
  };
}
