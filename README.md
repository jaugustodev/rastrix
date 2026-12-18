# Rastrix

**Open source AI agent that finds the root cause of your incidents.**

When something breaks, Rastrix investigates it the way an on-call engineer would. It checks the metrics, follows the traces, reads the logs, looks for similar past incidents and recent deploys, and returns one report with the probable cause, the evidence behind it and a suggested fix.

Rastrix is read-only. It explains, you decide.

> 🚧 **Work in progress.** Rastrix is in early development and not ready to use yet.

## How it works

1. **You ask.** Someone asks in a chat panel, *"what happened in the last 30 minutes?"*, or a Grafana alert starts the investigation on its own.
2. **It investigates.** The agent always follows the same order:
   - **Metrics** first, to find what changed and when.
   - **Traces** next, to find where the errors or the slowness are.
   - **Logs** last, to read the exact error.

   It also looks for similar past incidents and checks what was deployed recently.
3. **It reports.** You get one report. Every cause cites its evidence, and when the evidence is weak, the report says so.

```mermaid
flowchart LR
  ask["Chat panel<br/>or Grafana alert"] --> agent["Rastrix agent"]
  agent --> metrics["Metrics"] --> traces["Traces"] --> logs["Logs"]
  agent --> kb["Similar past<br/>incidents"]
  agent --> deploys["Recent<br/>deploys"]
  logs --> report["One report"]
  kb --> report
  deploys --> report
```

## Example report

```text
Probable cause: the SMS provider started failing after deploy v1.4.2 (14:02).
Confidence: high

Evidence
- Metrics: 5xx rate on POST /notifications went from 0.1% to 78% at 14:03, only for channel=sms.
- Traces: 412 failed sms.send spans with ECONNREFUSED. email.send spans are healthy.
- Logs: "SMS provider unreachable" from 14:03, 40 s after the deploy.
- Similar incident: postmortems/2026-03-18-sms-provider-outage-after-deploy.md

Timeline
14:02 deploy v1.4.2 · 14:03 first errors · 14:05 alert fired

Suggested fix
Roll back to v1.4.1, then check the SMS provider credentials in the new release.
```

## Where you talk to it

Rastrix runs as its own service, next to your systems and never inside them. When your database goes down, the agent is still up, because it reads your telemetry, not your system.

Every entry point asks the same thing (what happened in this time window?) and gets the same report back:

- **A chat panel** inside your own web page.
- **A Grafana alert**, which starts an investigation as soon as it fires.
- **The HTTP API**, so any other tool, like Slack, can call it.

## Architecture

```mermaid
flowchart LR
  subgraph service["Your services"]
    app["API"]
  end

  subgraph obs["Grafana stack"]
    alloy["Alloy<br/>(OpenTelemetry collector)"]
    mimir[("Mimir<br/>metrics")]
    tempo[("Tempo<br/>traces")]
    loki[("Loki<br/>logs")]
    grafana["Grafana<br/>dashboards and alerts"]
  end

  subgraph rastrix["Rastrix"]
    agent["Agent"]
    kb[("Knowledge base<br/>Postgres + pgvector")]
  end

  chat["Chat panel"]
  openrouter["OpenRouter<br/>(any LLM)"]
  github["GitHub"]

  app -->|OTLP| alloy
  alloy --> mimir
  alloy --> tempo
  alloy --> loki
  mimir --> grafana
  tempo --> grafana
  loki --> grafana
  chat -->|question and report| agent
  grafana -->|alert| agent
  agent -->|Grafana MCP| grafana
  agent -->|similar incidents| kb
  agent -->|recent deploys| github
  agent -->|reasoning| openrouter
```

- **Your services** send metrics, traces and logs with OpenTelemetry.
- **The Grafana stack** stores them and fires the alerts.
- **The agent** reads that data through the Grafana MCP server, searches the knowledge base, checks recent deploys on GitHub and writes the report.
- **The knowledge base** holds your post-mortems and runbooks.
- **The language model** is any model on [OpenRouter](https://openrouter.ai), with your own API key.

## Knowledge base

Rastrix learns from your own post-mortems and runbooks, so it can say *"this looks like the outage from March"* and point to the document.

```mermaid
flowchart LR
  subgraph ingest["Loading the documents"]
    files["Markdown files"] --> chunks["Small chunks"] --> vectors["Embeddings"] --> db[("Postgres<br/>+ pgvector")]
  end

  subgraph query["Answering"]
    question["Question"] --> meaning["Search by meaning"]
    question --> words["Search by words"]
    meaning --> best["Best 5 chunks"]
    words --> best
    best --> llm["Language model"] --> answer["Answer citing<br/>the document"]
  end
```

- **Search by meaning** finds text about the same idea, even when it uses other words.
- **Search by words** finds exact terms, like `ECONNREFUSED`.
- The two lists are joined and the best chunks go to the model, which must cite the document of every fact and say so when the documents do not have the answer.

## Demo

The repository includes a small notifications service (email and SMS) that breaks on purpose, so you can watch Rastrix at work.

| Incident | What breaks | What Rastrix should find |
|---|---|---|
| Many 5xx errors | The SMS provider starts failing after a deploy | Errors only on SMS sends, failing `sms.send` spans, and a new version right before |
| Slow API | The email provider gets slow | Higher sending latency, with the time spent inside `email.send` |
| Database down | Postgres stops under load | Database connection errors in the traces and logs |

The demo page has the Rastrix chat right next to the notifications. You break something with a button, ask what happened, and watch the agent investigate.

```text
+------------------------------------------------------------------+
| Notifications demo                      |  Rastrix               |
|                                         |------------------------|
|  [ Send email ]  [ Send SMS ]           |  You: what happened in |
|                                         |  the last 30 minutes?  |
|  Break something:                       |                        |
|  [ SMS provider down ]                  |  Rastrix: checking     |
|  [ Slow email ]                         |  metrics... traces...  |
|  [ Database down ]                      |  Probable cause: ...   |
|                                         |                        |
|  Recent notifications ...               |  [ type here...      ] |
+------------------------------------------------------------------+
```

The chat looks like part of the page, but it talks directly to the agent, never through the notifications API:

```text
Page ──> Notifications API ──> database      (can break)
Page ──> Rastrix agent ──> Grafana           (keeps working)
```

So when the database goes down, the notifications fail, which is the incident, and the chat keeps answering.

## Built with

TypeScript · Node.js · LangGraph.js · OpenTelemetry · Grafana · Postgres + pgvector · OpenRouter · React · Docker

## Contributing

Ideas and feedback are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
