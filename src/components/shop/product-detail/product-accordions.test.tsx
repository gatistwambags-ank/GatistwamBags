import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { products } from "@/lib/catalog/data/products";
import { ProductAccordions } from "./product-accordions";

describe("ProductAccordions", () => {
  it("renders description expanded by default and all section triggers", () => {
    const product = products[0];
    render(<ProductAccordions product={product} />);

    expect(screen.getByText(product.description)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Material and care" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dimensions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shipping and returns" })).toBeInTheDocument();
  });

  it("does not lock accordion content to a fixed Radix height variable and keeps motion-reduce + offset focus ring", () => {
    const product = {
      ...products[0],
      dimensions: "24 x 24 x 12 cm (height includes handle drop of 18 cm)",
      description: "Very long description. ".repeat(30),
    };
    const { container } = render(<ProductAccordions product={product} />);

    const dimensionsTrigger = screen.getByRole("button", { name: "Dimensions" });
    expect(dimensionsTrigger.className).toContain("focus-visible:ring-offset-2");
    expect(dimensionsTrigger.className).toContain("motion-reduce:transition-none");

    fireEvent.click(dimensionsTrigger);
    expect(screen.getByText(product.dimensions)).toBeInTheDocument();

    const content = container.querySelector('[data-slot="accordion-content"][data-state="open"]');
    expect(content).toBeInTheDocument();
    expect(content?.className).toContain("motion-reduce:animate-none");
    expect(content?.innerHTML).not.toContain("h-(--radix-accordion-content-height)");

    const innerDiv = content?.firstElementChild as HTMLElement;
    expect(innerDiv).toBeInTheDocument();
    expect(innerDiv.className).not.toContain("h-(--radix-accordion-content-height)");
  });
});
