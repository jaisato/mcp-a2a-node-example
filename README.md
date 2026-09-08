# MCP + A2A Agent Demo (Node.js)

Este repositorio muestra una implementación completa y didáctica de:

- Un **servidor MCP** (Model Context Protocol) con herramientas.
- Un **cliente MCP** que consume dichas herramientas por `stdio`.
- Dos agentes que se comunican por **A2A (Agent-to-Agent)** sobre HTTP.
- Una capa de **agente de IA** que resume resultados (OpenAI opcional, fallback local incluido).

El objetivo es mostrar una arquitectura modular y extensible para sistemas multi-agente donde un agente delega ejecución de tareas a otro agente con acceso a herramientas MCP.

## Arquitectura

```mermaid
flowchart LR
    O[Agent Orchestrator] -->|A2A task.request| W[Agent Worker]
    W -->|MCP callTool| M[MCP Server]
    M -->|tool result| W
    W -->|A2A task.response| O
    O -->|LLM summary| U[Usuario]
```

## Estructura del proyecto

```text
mcp-a2a-node-example/
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── src/
    ├── a2a/
    │   ├── orchestrator-agent.js
    │   ├── protocol.js
    │   └── worker-agent.js
    ├── ai/
    │   └── llm.js
    ├── demo.js
    └── mcp/
        ├── client.js
        └── server.js
```

## Componentes

### 1) `src/mcp/server.js` (Servidor MCP)
Expone 3 tools:

- `sum(a, b)`: suma dos números.
- `multiply(a, b)`: multiplica dos números.
- `current_time()`: devuelve hora ISO actual.

Está implementado con `@modelcontextprotocol/sdk` y transporte `StdioServerTransport`.

### 2) `src/mcp/client.js` (Cliente MCP)
Arranca el servidor MCP como subproceso (`node src/mcp/server.js`) y llama herramientas con:

- `listTools()`
- `callTool(name, args)`
- `close()`

Esto permite que cualquier agente pueda reutilizar el cliente MCP sin acoplarse al transporte.

### 3) `src/a2a/protocol.js` (Contrato A2A)
Define y valida el mensaje A2A con `zod`.

Tipos:

- `task.request`
- `task.response`
- `task.error`

Campos clave del envelope:

- `protocol: "A2A/1.0"`
- `messageId`
- `correlationId`
- `from`, `to`
- `timestamp`
- `payload`

### 4) `src/a2a/worker-agent.js` (Agente Worker)
Expone endpoints:

- `GET /health`
- `POST /a2a/message`

Recibe tareas A2A y las resuelve a través del cliente MCP:

- `math.add` -> `sum`
- `math.multiply` -> `multiply`
- `time.now` -> `current_time`

### 5) `src/a2a/orchestrator-agent.js` (Agente Orquestador)
Construye `task.request`, envía al worker y procesa la respuesta A2A.
Luego genera narrativa técnica mediante `src/ai/llm.js`.

### 6) `src/ai/llm.js` (Capa IA)
Modo dual:

- Con `OPENAI_API_KEY`: usa `openai.responses.create`.
- Sin key: fallback local determinista (sin llamadas externas).

### 7) `src/demo.js` (Demo E2E)
Levanta el worker y ejecuta 3 escenarios:

- `math.add`
- `math.multiply`
- `time.now`

Imprime:

- Mensaje A2A request
- Mensaje A2A response
- Narrativa del agente IA

## Requisitos

- Node.js `>= 18`
- npm `>= 9`

## Instalación

```bash
npm install
```

## Ejecución rápida (demo completa)

```bash
npm run demo
```

## Ejecutar solo el worker A2A

```bash
npm run start:worker
```

Healthcheck:

```bash
curl http://127.0.0.1:7071/health
```

## Configuración opcional de IA (OpenAI)

1. Copia variables:

```bash
cp .env.example .env
```

2. Rellena:

```bash
OPENAI_API_KEY=<tu_api_key>
OPENAI_MODEL=gpt-4.1-mini
```

3. Ejecuta con entorno cargado (ejemplo):

```bash
node --env-file=.env src/demo.js
```

## Ejemplo de mensaje A2A

Request:

```json
{
  "protocol": "A2A/1.0",
  "type": "task.request",
  "messageId": "...",
  "from": "agent.orchestrator",
  "to": "agent.worker.mcp",
  "timestamp": "2026-04-19T12:00:00.000Z",
  "payload": {
    "task": "math.add",
    "input": { "a": 7, "b": 35 }
  }
}
```

Response:

```json
{
  "protocol": "A2A/1.0",
  "type": "task.response",
  "messageId": "...",
  "correlationId": "...",
  "from": "agent.worker.mcp",
  "to": "agent.orchestrator",
  "timestamp": "2026-04-19T12:00:00.200Z",
  "payload": {
    "task": "math.add",
    "input": { "a": 7, "b": 35 },
    "result": {
      "task": "math.add",
      "mcpTool": "sum",
      "raw": { "tool": "sum", "a": 7, "b": 35, "result": 42 }
    }
  }
}
```

## Decisiones de arquitectura

- **Separación por capas**: protocolo A2A, integración MCP y lógica IA están desacopladas.
- **Contrato explícito**: validación del envelope A2A con `zod` para robustez.
- **Extensibilidad**: nuevas tareas A2A se agregan en el worker, mapeando a nuevas tools MCP.
- **Portabilidad**: el demo funciona incluso sin credenciales cloud (fallback local).

## Próximas extensiones recomendadas

- Añadir autenticación y firma de mensajes A2A.
- Persistir trazas en base de datos para observabilidad.
- Introducir retries/backoff y idempotencia por `messageId`.
- Escalar a varios workers con enrutador A2A.

## Licencia

MIT

## Pruebas locales

`npm test` ejecuta pruebas MCP por stdio y HTTP contra un worker en puerto
efímero. No necesita claves, modelos ni servicios externos. Las herramientas
aritméticas exigen números JSON finitos: rechazan cadenas, booleanos, nulos,
operandos ausentes y operaciones cuyo resultado desborda a infinito. El worker
conserva esas validaciones y responde con `task.error` ante entradas inválidas.

### Pruebas del ciclo de vida del worker

`npm test` incluye `test/worker-start.test.js`, que verifica el arranque con un
puerto local ocupado, el reintento después de liberarlo, la prevención de un
segundo arranque y el cierre repetido. No invoca herramientas MCP ni
proveedores LLM. `start()` rechaza su promesa ante errores de escucha y
permite reintentar.
