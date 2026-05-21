import type { Metadata } from "next";
import { CodexShell } from "@/components/CodexShell";
import { AccountabilitySurface } from "@/components/accountability/AccountabilitySurface";

export const metadata: Metadata = {
  title: "Accountability ledger — Government of Ireland",
  description:
    "Government commitments, officeholders and decomposable delivery scores for the Irish public sector.",
};

export default function AccountabilityPage() {
  return (
    <CodexShell>
      <AccountabilitySurface />
    </CodexShell>
  );
}
