import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mcpServerPath = path.resolve(__dirname, "server.js");

export async function createMcpClient() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [mcpServerPath],
  });

  const client = new Client(
    {
      name: "demo-mcp-client",
      version: "1.0.0",
    },
    {
      capabilities: {},
    },
  );

  await client.connect(transport);

  return {
    listTools: async () => client.listTools(),
    callTool: async (name, args = {}) =>
      client.callTool({
        name,
        arguments: args,
      }),
    close: async () => {
      await client.close();
    },
  };
}

export function extractToolText(toolResponse) {
  const firstItem = toolResponse?.content?.[0];

  if (!firstItem || firstItem.type !== "text") {
    return "";
  }

  return firstItem.text;
}
