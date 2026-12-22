import type { Metadata } from "next";
import TenantShell from "./tenant-shell";

// Tenant QR pages show a tenant's own stay details: keep them out of search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function TenantLayout({ children }: { children: React.ReactNode }) {
  return <TenantShell>{children}</TenantShell>;
}
