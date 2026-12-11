# ADR 0001: Use OpenRouter as the LLM gateway

- **Status:** Accepted
- **Date:** 2026-12-11
- **Related:** [#80](https://github.com/jaugustodev/rastrix/pull/80), [#81](https://github.com/jaugustodev/rastrix/pull/81)

## Context

The Rastrix agent calls a large language model to investigate incidents and explain their probable cause. How the agent reaches models affects users, contributors, cost and reliability.

The forces behind this decision:

- Users should be able to choose any model using their own API key.
- Contributors and early users must be able to run the project without a paid account on a single vendor, so free models must work.
- The agent is most needed during failures, so one rate-limited or unavailable model or provider should not fail the request.
- The LLM provider should be replaceable without changing application or API code.

## Decision

Route all LLM calls through [OpenRouter](https://openrouter.ai) using the official `@openrouter/sdk`.

The provider stays behind the `ChatModel` port (`agent/src/domain/chat/chat-model.ts`). Only `OpenRouterChatModel` (`agent/src/infra/openrouter/`) imports OpenRouter code.

Key integration choices:

- **Ordered model fallback:** `CHAT_MODELS` defines up to 3 models (OpenRouter's limit). OpenRouter tries them in order and falls back across providers within each model (`allowFallbacks: true`, sorted by `throughput` and requiring parameter support).
- **Single credential:** Only `OPENROUTER_API_KEY` is required. The default model is `openrouter/free` (with free reasoning models in `.env.example`).
- **Usage visibility:** Every call logs the answering model, token breakdown (prompt, completion, reasoning) and cost in USD.
- **Data policy:** Currently configured with `dataCollection: "allow"` and `zdr: false` so free models work with demo data. Both can be tightened (`dataCollection: "deny"`, `zdr: true`) for sensitive data.

## Consequences

Positive:

- One API and one key give access to many models and providers. Switching models is a configuration change.
- Model and provider fallback are handled by the gateway instead of custom routing code.
- Free models allow development and demos at no cost.
- Token usage and cost are observable per request.
- Code outside the OpenRouter adapter remains independent of OpenRouter.

Negative:

- Prompts, including incident data, pass through OpenRouter before reaching the upstream provider. With the current defaults (`dataCollection: "allow"`, `zdr: false`), Rastrix must only be used with demo or non-sensitive data.
- Free models have rate limits and can vary in availability and behavior.
- The fallback list is capped at 3 models by OpenRouter.
- The project depends on OpenRouter's availability, API and pricing.

## Alternatives

- **Direct SDK of one provider (OpenAI, Anthropic):** Shorter data path, but locks the project to one vendor and requires a paid account from every contributor.
- **Local open models (Ollama, vLLM):** Keeps data local, but requires hardware and setup that make the project harder to try.
- **Custom multi-provider router:** Full control, but rebuilds routing, fallback and billing tracking that OpenRouter already provides.

## Revisit when

- Production or sensitive incident data requires strict data residency or approved direct providers (first step: switch to `dataCollection: "deny"` and `zdr: true`; if still insufficient, add a direct provider adapter).
- Free-tier limits or the 3-model cap make the default experience unreliable.

Changing the provider means writing a new `ChatModel` implementation. The use case, controller and API do not change.
