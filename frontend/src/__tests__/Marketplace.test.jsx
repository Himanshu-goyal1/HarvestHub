// ============================================================================
// React Testing Library + Jest UI Test Example (CLO06)
// Demonstrates testing component rendering and user click events.
// ============================================================================

import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProduceCard from "../components/ProduceCard";

const sampleProduct = {
  product_id: 1,
  product_name: "Sharbati Wheat",
  description: "Sun-dried golden wheat harvested this season.",
  category_name: "Grains",
  farmer_name: "Harpreet Singh",
  farmer_location: "Banur, Punjab",
  price: 32,
  quantity: 100,
  unit: "kg",
  grade: "Grade A",
};

describe("ProduceCard", () => {
  test("renders crop name, farmer name, and price", () => {
    render(
      <MemoryRouter>
        <ProduceCard product={sampleProduct} onAddToCart={() => {}} />
      </MemoryRouter>
    );

    expect(screen.getByText("Sharbati Wheat")).toBeInTheDocument();
    expect(screen.getByText("Harpreet Singh")).toBeInTheDocument();
    expect(screen.getByText("₹32.00")).toBeInTheDocument();
  });

  test("calls onAddToCart when Add button is clicked", () => {
    const handleAdd = jest.fn();
    render(
      <MemoryRouter>
        <ProduceCard product={sampleProduct} onAddToCart={handleAdd} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    expect(handleAdd).toHaveBeenCalledTimes(1);
    expect(handleAdd).toHaveBeenCalledWith(sampleProduct);
  });
});
