import Footer from "@/components/global/footer";
import Header from "@/components/global/header";

// Server-rendered so search engines see the homepage content. Signed-in owners are
// sent to their dashboard by <RedirectIfSignedIn /> on the page itself.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="bg-background min-h-[calc(var(--screen-dvh)-var(--header-height))]">{children}</main>
      <Footer />
    </>
  );
}
