import type { Metadata } from "next";
import PrivateShell from "./private-shell";

// The signed-in app is private: keep it out of search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return <PrivateShell>{children}</PrivateShell>;
}
