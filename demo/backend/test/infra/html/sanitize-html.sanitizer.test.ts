import { describe, expect, it } from "vitest";
import { SanitizeHtmlSanitizer } from "../../../src/infra/html/sanitize-html.sanitizer.ts";

const sanitizer = new SanitizeHtmlSanitizer();

describe("SanitizeHtmlSanitizer", () => {
  it("removes scripts and their content", async () => {
    expect(await sanitizer.sanitize("<p>Hello</p><script>steal()</script>")).toBe("<p>Hello</p>");
  });

  it("removes event handlers but keeps the safe attributes", async () => {
    const clean = await sanitizer.sanitize('<img src="https://example.com/logo.png" onerror="steal()">');

    expect(clean).not.toContain("onerror");
    expect(clean).toContain('src="https://example.com/logo.png"');
  });

  it("removes javascript links but keeps the link text", async () => {
    const clean = await sanitizer.sanitize('<a href="javascript:steal()">Click</a>');

    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("Click");
  });

  it("keeps mailto and tel links", async () => {
    const clean = await sanitizer.sanitize('<a href="mailto:ana@example.com">Mail</a><a href="tel:+5511999999999">Call</a>');

    expect(clean).toContain('href="mailto:ana@example.com"');
    expect(clean).toContain('href="tel:+5511999999999"');
  });

  it("removes forms and iframes", async () => {
    const clean = await sanitizer.sanitize(
      '<form action="https://fake.example"><input name="password"></form><iframe src="https://fake.example"></iframe>',
    );

    expect(clean).not.toContain("<form");
    expect(clean).not.toContain("<input");
    expect(clean).not.toContain("<iframe");
  });

  it("keeps the table layout and the inline styles that emails use", async () => {
    const clean = await sanitizer.sanitize(
      '<table role="presentation" width="100%" cellpadding="0" bgcolor="#ffffff"><tr><td align="center" style="color:#0f172a">Hi</td></tr></table>',
    );

    expect(clean).toContain('role="presentation"');
    expect(clean).toContain('cellpadding="0"');
    expect(clean).toContain('bgcolor="#ffffff"');
    expect(clean).toContain('align="center"');
    expect(clean).toContain("color:#0f172a");
  });

  it("keeps the tags of a whole document, so the title text is not left loose", async () => {
    const clean = await sanitizer.sanitize(
      '<html><head><meta charset="utf-8"><title>Order</title></head><body><p>Shipped</p></body></html>',
    );

    expect(clean).toContain("<title>Order</title>");
    expect(clean).toContain('<meta charset="utf-8" />');
    expect(clean).toContain("<body><p>Shipped</p></body>");
  });

  it("trims the spaces around the result", async () => {
    expect(await sanitizer.sanitize("  <p>Hi</p>  ")).toBe("<p>Hi</p>");
  });

  it("returns an empty string when nothing safe is left", async () => {
    expect(await sanitizer.sanitize("<script>steal()</script>")).toBe("");
  });

  it("cleans the html in another thread, so the main thread keeps running meanwhile", async () => {
    const events: string[] = [];

    const cleaning = sanitizer.sanitize('<p onclick="steal()">Hi</p>'.repeat(50_000)).then(() => events.push("cleaned"));
    await new Promise((resolve) => setTimeout(resolve, 10));
    events.push("timer");
    await cleaning;

    expect(events).toEqual(["timer", "cleaned"]);
  });

  it("rejects instead of waiting forever when the worker dies, and starts a new worker on the next call", async () => {
    const crashing = new SanitizeHtmlSanitizer(new URL("./crashing.worker.ts", import.meta.url));

    await expect(crashing.sanitize("crash")).rejects.toThrow("Html sanitizer stopped before answering");
    expect(await crashing.sanitize("<p>Hi</p>")).toBe("<p>Hi</p>");
  });
});
