import { formatDate, formatExperience, getErrorMessage } from "./format";
import { getStageLabel, getStatusLabel } from "./constants";

describe("candidate display helpers", () => {
  it("formats a valid date and gives a useful fallback for invalid input", () => {
    expect(formatDate("2024-01-02T00:00:00.000Z")).toBe("2 Jan 2024");
    expect(formatDate("not a date")).toBe("Date unavailable");
  });

  it("uses singular only for one year and handles zero", () => {
    expect(formatExperience(1)).toBe("1 year");
    expect(formatExperience(0)).toBe("0 years");
    expect(formatExperience(12)).toBe("12 years");
  });

  it("uses error messages when meaningful and fallback for unknown errors", () => {
    expect(getErrorMessage(new Error("Save failed"))).toBe("Save failed");
    expect(getErrorMessage(new Error("  "))).toContain("Something went wrong");
    expect(getErrorMessage({ message: "not trusted" })).toContain("Something went wrong");
  });

  it("maps known workflow states and reports unknown states", () => {
    expect(getStatusLabel("in_progress")).toBe("In progress");
    expect(getStatusLabel("unexpected")).toBe("Unknown status");
    expect(getStageLabel("technical_interview")).toBe("Technical interview");
    expect(getStageLabel("unexpected")).toBe("Unknown stage");
  });
});
