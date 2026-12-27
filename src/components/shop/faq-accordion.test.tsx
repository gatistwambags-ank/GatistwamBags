import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { faqGroups } from "@/config/faq";
import { FaqAccordion } from "./faq-accordion";

describe("FaqAccordion", () => {
  it("renders every question text", () => {
    render(<FaqAccordion groups={faqGroups} />);

    for (const group of faqGroups) {
      for (const item of group.items) {
        expect(screen.getByText(item.question)).toBeInTheDocument();
      }
    }
  });

  it("expands long FAQ answers without fixed height locking", () => {
    const longAnswer = "Full answer line. ".repeat(40).trim();
    const { container } = render(
      <FaqAccordion
        groups={[
          {
            id: "test-group",
            title: "Test FAQ",
            items: [{ id: "long-q", question: "How tall is the answer?", answer: longAnswer }],
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "How tall is the answer?" }));
    expect(screen.getByText(longAnswer)).toBeInTheDocument();

    const content = container.querySelector('[data-slot="accordion-content"]');
    expect(content?.firstElementChild?.className).not.toContain("h-(--radix-accordion-content-height)");
  });
});
