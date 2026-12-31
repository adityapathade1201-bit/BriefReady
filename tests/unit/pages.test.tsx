import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

describe("Landing page and Workspace rendering", () => {
  it("renders the landing page with hero headline, workflow, and workspace CTA", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        name: /Turn vague requests into clear, actionable project briefs\./i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /Create a brief/i })
    ).toHaveAttribute("href", "/workspace");

    expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Unclear").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Missing").length).toBeGreaterThan(0);
  });

  it("renders the workspace input area, Analyze button, and empty state", () => {
    render(<WorkspaceShell maxInputCharacters={10000} />);

    expect(
      screen.getByLabelText(/Client project request text/i)
    ).toBeInTheDocument();
    expect(screen.getByText("0 / 10,000 characters")).toBeInTheDocument();
    expect(screen.getByText("No Verified Brief Yet")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Analyze & Verify Request/i })
    ).toBeDisabled();
  });
});
