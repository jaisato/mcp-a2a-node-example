import express from "express";
import { createMcpClient, extractToolText } from "../mcp/client.js";
import {
  createTaskError,
  createTaskResponse,
  validateA2AMessage,
} from "./protocol.js";

export function createWorkerAgent({
  agentId = "agent.worker.mcp",
  port = 7071,
} = {}) {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", agentId });
  });

  app.post("/a2a/message", async (req, res) => {
    let message;

    try {
      message = validateA2AMessage(req.body);
    } catch (error) {
      return res.status(400).json({
        error: "Mensaje A2A invalido",
        details: error.message,
      });
    }

    if (message.type !== "task.request") {
      return res.status(400).json({
        error: "Solo se aceptan mensajes task.request",
      });
    }

    try {
      const result = await executeTaskWithMcp(message.payload.task, message.payload.input);
      const response = createTaskResponse({
        request: message,
        from: agentId,
        result,
      });

      return res.json(response);
    } catch (error) {
      const response = createTaskError({
        request: message,
        from: agentId,
        error: {
          message: error.message,
        },
      });

      return res.status(500).json(response);
    }
  });

  let server;

  return {
    agentId,
    get port() { return server?.address()?.port ?? port; },
    async start() {
      if (server) {
        throw new Error("El worker ya está iniciado");
      }
      await new Promise((resolve, reject) => {
        const startingServer = app.listen(port);
        server = startingServer;
        const onError = (error) => {
          if (server === startingServer) server = undefined;
          reject(error);
        };
        startingServer.once("error", onError);
        startingServer.once("listening", () => {
          startingServer.off("error", onError);
          resolve();
        });
      });
    },
    async stop() {
      if (!server) {
        return;
      }

      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          server = undefined;
          resolve();
        });
      });
    },
  };
}

async function executeTaskWithMcp(task, input = {}) {
  const client = await createMcpClient();

  try {
    if (task === "math.add") {
      const mcpResponse = await client.callTool("sum", {
        a: input.a,
        b: input.b,
      });

      return {
        task,
        mcpTool: "sum",
        raw: JSON.parse(extractToolText(mcpResponse) || "{}"),
      };
    }

    if (task === "math.multiply") {
      const mcpResponse = await client.callTool("multiply", {
        a: input.a,
        b: input.b,
      });

      return {
        task,
        mcpTool: "multiply",
        raw: JSON.parse(extractToolText(mcpResponse) || "{}"),
      };
    }

    if (task === "time.now") {
      const mcpResponse = await client.callTool("current_time", {});

      return {
        task,
        mcpTool: "current_time",
        raw: JSON.parse(extractToolText(mcpResponse) || "{}"),
      };
    }

    throw new Error(`Task A2A no soportada: ${task}`);
  } finally {
    await client.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const worker = createWorkerAgent();

  worker
    .start()
    .then(() => {
      console.log(
        `[worker-agent] iniciado en http://127.0.0.1:${worker.port} (agentId=${worker.agentId})`,
      );
    })
    .catch((error) => {
      console.error("No se pudo iniciar worker-agent:", error);
      process.exit(1);
    });
}
