import { requireThat as check } from "./providers.js";

export function modelFor(env) {
  const model = env.OPENROUTER_MODEL || "openrouter/free";
  check(
    model === "openrouter/free" ||
      /^[a-z0-9_.-]+\/[a-z0-9_.-]+:free$/i.test(model),
    "Only free models are permitted",
  );
  return model;
}
export function enabled(env) {
  return env.ENABLE_OPENROUTER === "on" && !!env.OPENROUTER_API_KEY;
}
export async function complete(env, system, input, transport = fetch) {
  check(enabled(env), "OpenRouter disabled");
  const model = modelFor(env);
  const content = JSON.stringify(input);
  check(content.length <= 24000, "Context limit exceeded");
  const r = await transport("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: "Bearer " + env.OPENROUTER_API_KEY,
      "Content-Type": "application/json",
      "X-Title": "DomainPilot",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content },
      ],
      max_tokens: 1100,
      temperature: 0.2,
      stream: false,
      provider: {
        allow_fallbacks: false,
        data_collection: "deny",
        max_price: { prompt: 0, completion: 0, request: 0 },
      },
    }),
  });
  check(r.ok && r.body, "OpenRouter request failed");
  const reader = r.body.getReader();
  let bytes = 0,
    raw = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      check(bytes <= 96000, "Response limit exceeded");
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } finally {
    await reader.cancel();
  }
  const res = JSON.parse(raw),
    choice = res.choices?.[0];
  check(
    !res.error &&
      choice?.finish_reason === "stop" &&
      typeof choice.message?.content === "string",
    "Incomplete model response",
  );
  check(choice.message.content.length <= 16000, "Output limit exceeded");
  const output = JSON.parse(
    choice.message.content
      .trim()
      .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
      .replace(/\s*\x60\x60\x60$/, ""),
  );
  const usage = res.usage || {};
  const tokens = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);
  return {
    output,
    model: typeof res.model === "string" ? res.model.slice(0, 120) : model,
    usage: {
      input: tokens(usage.prompt_tokens),
      output: tokens(usage.completion_tokens),
      cost:
        typeof usage.cost === "number" &&
        Number.isFinite(usage.cost) &&
        usage.cost >= 0
          ? usage.cost
          : null,
    },
  };
}
