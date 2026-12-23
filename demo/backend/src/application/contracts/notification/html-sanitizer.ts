export interface HtmlSanitizer {
  sanitize(html: string): string;
}