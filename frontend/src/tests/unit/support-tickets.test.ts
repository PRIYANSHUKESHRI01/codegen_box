import { describe, expect, it } from "vitest";
import {
  formatSupportCategory,
  getSupportStatusMeta,
  SUPPORT_STATUS_META,
  SUPPORT_STEPS,
} from "@/lib/supportTickets";

describe("supportTickets helpers", () => {
  it("maps every backend ticket status to human labels and progression steps", () => {
    expect(getSupportStatusMeta("open").label).toBe("Sent");
    expect(getSupportStatusMeta("in_review").label).toBe("Under Review");
    expect(getSupportStatusMeta("replied").label).toBe("Replied");
    expect(getSupportStatusMeta("resolved").label).toBe("Resolved");
    expect(getSupportStatusMeta("closed").label).toBe("Closed");
    expect(getSupportStatusMeta("unknown").value).toBe("open");

    expect(SUPPORT_STEPS.map((s) => s.key)).toEqual([
      "open",
      "in_review",
      "replied",
      "resolved",
    ]);
    expect(SUPPORT_STATUS_META.replied.stepIndex).toBe(2);
  });

  it("formats support ticket categories cleanly", () => {
    expect(formatSupportCategory("general_inquiry")).toBe("General Inquiry");
    expect(formatSupportCategory("proctoring_help")).toBe("Proctoring Help");
    expect(formatSupportCategory("custom_topic_name")).toBe("Custom Topic Name");
    expect(formatSupportCategory(null)).toBe("General Inquiry");
  });
});
