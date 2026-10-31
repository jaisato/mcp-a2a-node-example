import crypto from "node:crypto";
import { z } from "zod";

export const A2A_PROTOCOL_VERSION = "A2A/1.0";

export const A2AMessageSchema = z.object({
  protocol: z.literal(A2A_PROTOCOL_VERSION),
  type: z.enum(["task.request", "task.response", "task.error"]),
  messageId: z.string().min(1),
  correlationId: z.string().min(1).optional(),
  from: z.string().min(1),
  to: z.string().min(1),
  timestamp: z.string().datetime(),
  // zod 4 exige el esquema de la clave; antes z.record(valor) la daba por string.
  payload: z.record(z.string(), z.any()),
});

export function validateA2AMessage(message) {
  return A2AMessageSchema.parse(message);
}

export function createTaskRequest({ from, to, task, input }) {
  return {
    protocol: A2A_PROTOCOL_VERSION,
    type: "task.request",
    messageId: crypto.randomUUID(),
    from,
    to,
    timestamp: new Date().toISOString(),
    payload: {
      task,
      input,
    },
  };
}

export function createTaskResponse({ request, from, result }) {
  return {
    protocol: A2A_PROTOCOL_VERSION,
    type: "task.response",
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    from,
    to: request.from,
    timestamp: new Date().toISOString(),
    payload: {
      task: request.payload.task,
      input: request.payload.input,
      result,
    },
  };
}

export function createTaskError({ request, from, error }) {
  return {
    protocol: A2A_PROTOCOL_VERSION,
    type: "task.error",
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    from,
    to: request.from,
    timestamp: new Date().toISOString(),
    payload: {
      task: request.payload.task,
      input: request.payload.input,
      error,
    },
  };
}
