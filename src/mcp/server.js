import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  {
    name: "demo-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

const TOOLS = [
  {
    name: "sum",
    description: "Suma dos numeros y devuelve el resultado.",
    inputSchema: {
      type: "object",
      properties: {
        a: { type: "number", description: "Primer operando" },
        b: { type: "number", description: "Segundo operando" },
      },
      required: ["a", "b"],
    },
  },
  {
    name: "multiply",
    description: "Multiplica dos numeros y devuelve el resultado.",
    inputSchema: {
      type: "object",
      properties: {
        a: { type: "number", description: "Primer operando" },
        b: { type: "number", description: "Segundo operando" },
      },
      required: ["a", "b"],
    },
  },
  {
    name: "current_time",
    description: "Devuelve la hora actual en formato ISO.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "sum") {
    const a = args?.a;
    const b = args?.b;

    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      throw new McpError(ErrorCode.InvalidParams, "sum requiere a y b numericos");
    }

    const result = a + b;
    if (!Number.isFinite(result)) {
      throw new McpError(ErrorCode.InvalidParams, "sum requiere un resultado finito");
    }

    return {
      content: [{ type: "text", text: JSON.stringify({ tool: "sum", a, b, result }) }],
    };
  }

  if (name === "multiply") {
    const a = args?.a;
    const b = args?.b;

    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      throw new McpError(
        ErrorCode.InvalidParams,
        "multiply requiere a y b numericos",
      );
    }

    const result = a * b;
    if (!Number.isFinite(result)) {
      throw new McpError(ErrorCode.InvalidParams, "multiply requiere un resultado finito");
    }

    return {
      content: [
        { type: "text", text: JSON.stringify({ tool: "multiply", a, b, result }) },
      ],
    };
  }

  if (name === "current_time") {
    const now = new Date().toISOString();

    return {
      content: [{ type: "text", text: JSON.stringify({ tool: "current_time", now }) }],
    };
  }

  throw new McpError(ErrorCode.MethodNotFound, `Tool no soportada: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Error iniciando MCP server:", error);
  process.exit(1);
});
