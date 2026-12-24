import { extname } from "node:path";
import { MessageChannel, Worker } from "node:worker_threads";
import type { HtmlSanitizer } from "../../application/contracts/notification/html-sanitizer.ts";

const WORKER_FILE = new URL(`./sanitize-html.worker${extname(import.meta.url)}`, import.meta.url);

export class SanitizeHtmlSanitizer implements HtmlSanitizer {
  #worker: Worker | undefined;

  constructor(private readonly workerFile: URL = WORKER_FILE) {}

  sanitize(html: string): Promise<string> {
    const { port1, port2 } = new MessageChannel();

    return new Promise((resolve, reject) => {
      port1.once("message", (clean: string) => {
        port1.close();
        resolve(clean);
      });
      port1.once("close", () => reject(new Error("Html sanitizer stopped before answering")));
      this.#getWorker().postMessage({ html, port: port2 }, [port2]);
    });
  }

  #getWorker(): Worker {
    if (this.#worker === undefined) {
      const worker = new Worker(this.workerFile, { execArgv: [] });
      worker.unref();
      worker.on("error", () => this.#forget(worker));
      worker.on("exit", () => this.#forget(worker));
      this.#worker = worker;
    }

    return this.#worker;
  }

  #forget(worker: Worker): void {
    if (this.#worker === worker) {
      this.#worker = undefined;
    }
  }
}
