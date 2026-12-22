"use client";
import Footer from "@/components/global/footer";
import Header from "@/components/global/header"

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Layout({ children }: { children: React.ReactNode }) {

    const { propertyId } = useParams() as { propertyId: string };

    console.log("Property ID:", propertyId);
    return (
        <>
            {

                !propertyId ? <Navigate route={`/`} /> :

                    <>
                        <Header varient="public-property-route" />
                        <main className="bg-background min-h-[calc(var(--screen-dvh)-var(--header-height))]  py-12 ">
                            {children}
                        </main>
                        <Footer />

                    </>

            }
        </>
    );
}



const Navigate = ({ route }: { route?: string }) => {
    const router = useRouter();

    useEffect(() => {
        router.replace(route || `/sign-in?state=${window.location.href}`);
    }, [router, route]);

    return null;
};
