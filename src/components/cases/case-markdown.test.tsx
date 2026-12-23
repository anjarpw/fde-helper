import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseMarkdown } from "./case-markdown";

describe("case Markdown", () => {
  it("renders lists, bold and links, and never the text as HTML", () => {
    const html = renderToStaticMarkup(
      <CaseMarkdown
        text={
          "Intro <b>x</b>\n\n- **Frag Magenta**: a chatbot\n- [Source](https://example.com/a) (read)\n- [bad](javascript:alert(1))"
        }
      />,
    );
    expect(html).toContain("<p>Intro &lt;b&gt;x&lt;/b&gt;</p>");
    expect(html).toContain("<li><strong>Frag Magenta</strong>: a chatbot</li>");
    expect(html).toContain('href="https://example.com/a"');
    expect(
      renderToStaticMarkup(
        <CaseMarkdown text="_Self-reported._ snake_case_name stays" />,
      ),
    ).toBe(
      '<div class="space-y-2"><p><em>Self-reported.</em> snake_case_name stays</p></div>',
    );
    // shown as text, not as a link
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain("<li>[bad](javascript:alert(1))</li>");
  });
});
