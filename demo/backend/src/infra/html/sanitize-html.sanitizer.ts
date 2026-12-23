import sanitizeHtml from "sanitize-html";
import type { HtmlSanitizer } from "../../application/contracts/notification/html-sanitizer.ts";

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

export class SanitizeHtmlSanitizer implements HtmlSanitizer {
  sanitize(html: string): string {
    return sanitizeHtml(html, EMAIL_HTML).trim();
  }
}