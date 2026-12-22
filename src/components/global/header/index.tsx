"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MdImportantDevices, MdDone } from "react-icons/md";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "../../ui/popover";
import { useTheme } from "next-themes";
import { Button } from "../../ui/button";
import { LuBookOpen, LuMoon, LuSun } from "react-icons/lu";
import { usePathname } from "next/navigation";
import { useGetCurrentUser } from "@/hooks/use-get-current-user";
import Notifications from "../../notifications";
import RootHeaderComponent from "./root-header-component";
import { usePropertyIdStore } from "@/hooks/use-propertyId";
import { homeNavLinks, navLinks } from "@/constants/config";
import Logo from "../logo";

const themes = [
  {
    label: "Light",
    icon: <LuSun />,
  },
  {
    label: "Dark",
    icon: <LuMoon />,
  },
  {
    label: "System",
    icon: <MdImportantDevices />,
  },
];

export default function Header({ fullView = true, varient }: { fullView?: boolean, varient?: 'root-route' | 'public-property-route' }) {
  const [view, setView] = useState<"small" | "large" | "none">("none");
  const [isClient, setIsClient] = useState(false);
  const { theme, setTheme } = useTheme();
  const currentUser = useGetCurrentUser();
  const { propertyId } = usePropertyIdStore();
  const pathname = usePathname();
  const filteredNavLinks = propertyId ? navLinks.map((link) => ({ ...link, href: `/properties/${propertyId}${link.href}` })) : homeNavLinks;


  useEffect(() => {
    setIsClient(true);
  }, []);



  useEffect(() => {
    const handleResize = () => {
      setView(window.innerWidth < 1024 ? "small" : "large");
    };

    handleResize(); // set initial view
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (!isClient) return null;

  return (
    <header
      className={cn(
        " sticky top-0 z-50 w-full  bg-background  backdrop-blur-2xl border-b"
      )}
    >
      <div
        className={cn(
          "h-header flex items-center justify-between ",
          fullView ? "container" : "px-4 sm:px-6 lg:px-8 "
        )}
      >
        <Link href={currentUser.data ? "/dashboard" : "/"} className="shrink-0 flex items-end gap-1 ">

          <Logo />
        </Link>
        {/* <PropertyBreadcrumb /> */}
        <div className="flex items-center gap-1 lg:gap-4">
          {/* Owner Guide: why and how to use Kirayedar. Not shown on the tenant QR pages. */}
          {varient !== "public-property-route" && (
            <Button
              asChild
              variant={pathname === "/guide" ? "secondary" : "ghost"}
              size={view === "small" ? "icon" : "sm"}
            >
              <Link href="/guide" aria-label="Owner Guide" title="Owner Guide">
                <LuBookOpen className={view === "small" ? "size-6" : "size-4"} />
                {view !== "small" && <span>Owner Guide</span>}
              </Link>
            </Button>
          )}

          {isClient && (
            <Popover>
              <PopoverTrigger asChild>
                <Button size="icon" variant="ghost">
                  {theme === "light" && <LuSun className="size-6" />}
                  {theme === "dark" && <LuMoon className="size-6" />}
                  {theme === "system" && (
                    <MdImportantDevices className="size-6" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="grid w-44 grid-cols-1 gap-1 p-2 "
                align="end"
              >
                {themes.map(({ label, icon }) => (
                  <PopoverClose key={label} asChild>
                    <Button
                      className="flex w-full items-center justify-start gap-2 rounded text-sm font-normal "
                      size="sm"
                      variant="ghost"
                      onClick={() => setTheme(label.toLowerCase())}
                    >
                      {icon}
                      <span className="mr-auto">{label}</span>
                      {label.toLowerCase() === theme && <MdDone />}
                    </Button>
                  </PopoverClose>
                ))}
              </PopoverContent>
            </Popover>
          )}

          {isClient && !currentUser.isLoading && currentUser.data && propertyId && (
            <Notifications />
          )}


          {
            varient !== 'public-property-route' && <RootHeaderComponent view={view} currentUser={currentUser.data as TUser} navLinks={filteredNavLinks} />}


        </div>
      </div>
    </header>
  );
}



