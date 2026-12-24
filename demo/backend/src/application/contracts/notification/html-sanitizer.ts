export interface HtmlSanitizer {
  sanitize(html: string): Promise<string>;
}