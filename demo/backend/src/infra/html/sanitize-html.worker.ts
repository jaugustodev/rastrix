import { parentPort, type MessagePort } from "node:worker_threads";
import sanitizeHtml from "sanitize-html";

const EMAIL_HTML: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "html", "head", "body", "title", "meta"],
  allowedAttributes: {
    "*": ["style", "align", "valign", "width", "height", "bgcolor", "role", "dir", "lang"],
    a: ["href", "name", "target", "title"],
    img: ["src", "alt", "title", "width", "height", "border"],
    table: ["cellpadding", "cellspacing", "border"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan", "scope"],
    meta: ["charset", "name", "content"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
};

parentPort?.on("message", ({ html, port }: { html: string; port: MessagePort }) => {
  port.postMessage(sanitizeHtml(html, EMAIL_HTML).trim());
});
