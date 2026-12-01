"use client";

import { StaffLoginView } from "@/components/auth/StaffLoginView";

/**
 * Legacy route alias for `/aptrun-staff` so existing bookmarks and emails continue working without 404s.
 */
export default function MellowInternalLoginPage() {
  return <StaffLoginView />;
}
