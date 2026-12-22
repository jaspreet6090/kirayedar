"use client";

import Footer from "@/components/global/footer";
import Header from "@/components/global/header";
import Aside from "@/components/global/aside";
import { useGetCurrentUser } from "@/hooks/use-get-current-user";
import Loader from "@/components/global/loader";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FaWhatsapp } from "react-icons/fa6";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import Link from "next/link";
import { usePropertyIdStore } from "@/hooks/use-propertyId";

const phoneNumber = `919795997070`
const Layout = ({ children }: { children: React.ReactNode }) => {
  const currentUser = useGetCurrentUser();
  const clearPropertyId = usePropertyIdStore((s) => s.clearPropertyId);
  const pathname = usePathname();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true)
    const propertyIds = currentUser.data?.propertyIds ?? [];
    const hasSingleProperty = propertyIds.length === 1;
    const propertyId = propertyIds[0];

    // 🚀 Auto-enter property dashboard if only one property
    if (
      hasSingleProperty &&
      (pathname === "/dashboard" || pathname === "/properties")
    ) {
      router.replace(`/properties/${propertyId}/dashboard`);
      setIsLoading(false)
      return; // ⛔ stop further effects
    }

    // 🧹 Clear propertyId only on true top-level routes
    const clearRoutes = ["/", "/dashboard", "/properties", "/financial"];

    if (clearRoutes.includes(pathname)) {
      clearPropertyId();

    }
    setIsLoading(false)
  }, [
    pathname,
    router,
    clearPropertyId,
    currentUser.data?.propertyIds?.length,
  ]);



  return (
    <>
      <Header fullView={false} />
      <div className="flex items-start ">
        {currentUser.data && <Aside />}
        <div className="flex-1">
          {currentUser.isLoading || isLoading ? (
            <div className="flex h-[50vh]  justify-center items-center">
              <Loader />
            </div>
          ) : currentUser.data ? (
            <>
              <main className="min-h-[calc(var(--screen-dvh)-var(--header-height))] mb-24">
                {children}
              </main>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button className="fixed bottom-4 right-4 w-fit z-50 size-12 sm:hover:scale-110
               rounded-full bg-[#25d366] hover:bg-[#25d366] " size={"icon"} >
                      <Link href={`https://wa.me/${phoneNumber}`} target="_blank" rel="noopener noreferrer" ><FaWhatsapp className="text-white size-6" /></Link>
                    </Button>

                  </TooltipTrigger>
                  <TooltipContent>Contact on WhatsApp</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <Footer />
            </>
          ) : (
            <Navigate />
          )}
        </div>
      </div>
    </>
  );
};

export default Layout;

const Navigate = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/sign-in?state=${window.location.href}`);
  }, [router]);

  return null;
};
