import { parentPort, type MessagePort } from "node:worker_threads";

parentPort?.on("message", ({ html, port }: { html: string; port: MessagePort }) => {
  if (html === "crash") {
    throw new Error("Worker crashed");
  }

  port.postMessage(html);
});
