// Placeholder for the Rastrix agent: receives Grafana alert webhooks and only logs them.
// The real agent (roadmap Phase 7) will start an investigation from this payload.
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);

function log(entry) {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...entry }));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" }).end('{"status":"ok"}');
    return;
  }

  if (req.method === "POST" && req.url === "/alerts") {
    const body = await readBody(req);
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      log({ msg: "Invalid JSON payload", body });
      res.writeHead(400).end();
      return;
    }

    for (const alert of payload.alerts ?? []) {
      log({
        msg: "Alert received",
        status: alert.status,
        alertname: alert.labels?.alertname,
        labels: alert.labels,
        values: alert.values,
        startsAt: alert.startsAt,
        endsAt: alert.endsAt,
      });
    }
    log({ msg: "Raw payload", payload });

    res.writeHead(200, { "content-type": "application/json" }).end('{"received":true}');
    return;
  }

  // Stand-in for Slack while SLACK_WEBHOOK_URL is not set: logs the message Slack would show.
  if (req.method === "POST" && req.url === "/slack") {
    const body = await readBody(req);
    try {
      const message = JSON.parse(body);
      for (const attachment of message.attachments ?? []) {
        log({ msg: "Slack message (Slack not configured)", title: attachment.title, text: attachment.text });
      }
    } catch {
      log({ msg: "Slack message (Slack not configured)", body });
    }
    res.writeHead(200).end("ok");
    return;
  }

  res.writeHead(404).end();
});

server.listen(PORT, () => log({ msg: `Agent stub listening on :${PORT}` }));
