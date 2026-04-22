import OpenAI from "openai";

function buildFallbackNarrative({ task, input, rawResult, workerAgentId }) {
  return [
    `Respuesta generada en modo local (sin proveedor LLM externo).`,
    `Agente worker: ${workerAgentId}`,
    `Tarea: ${task}`,
    `Entrada: ${JSON.stringify(input)}`,
    `Resultado MCP: ${JSON.stringify(rawResult)}`,
  ].join("\n");
}

export async function narrateAgentResult({ task, input, rawResult, workerAgentId }) {
  if (!process.env.OPENAI_API_KEY) {
    return buildFallbackNarrative({ task, input, rawResult, workerAgentId });
  }

  try {
    const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const response = await client.responses.create({
      model,
      input: [
        {
          role: "system",
          content:
            "Eres un arquitecto de software. Resume el resultado tecnico de una tarea A2A de forma clara y profesional.",
        },
        {
          role: "user",
          content: JSON.stringify(
            {
              task,
              input,
              rawResult,
              workerAgentId,
            },
            null,
            2,
          ),
        },
      ],
      temperature: 0.2,
    });

    if (response.output_text && response.output_text.trim().length > 0) {
      return response.output_text.trim();
    }

    return buildFallbackNarrative({ task, input, rawResult, workerAgentId });
  } catch (error) {
    return [
      buildFallbackNarrative({ task, input, rawResult, workerAgentId }),
      `Nota: falló la llamada al proveedor LLM (${error.message}).`,
    ].join("\n");
  }
}
