import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

describe("Landing page and Workspace rendering", () => {
  it("renders the landing page with status labels and workspace link", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        name: /Turn vague client requests into verified, editable project briefs/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /Open Workspace/i })
    ).toHaveAttribute("href", "/workspace");

    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("Unclear")).toBeInTheDocument();
    expect(screen.getByText("Missing")).toBeInTheDocument();
  });

  it("renders the workspace input area, Analyze Request button, and empty state", () => {
    render(<WorkspaceShell maxInputCharacters={10000} />);

    expect(
      screen.getByLabelText(
        /Paste the client's raw email, message, or discovery notes/i
      )
    ).toBeInTheDocument();
    expect(screen.getByText("0 / 10,000 characters")).toBeInTheDocument();
    expect(screen.getByText("No Verified Brief Yet")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Analyze & Verify Request/i })
    ).toBeDisabled();
  });
});
