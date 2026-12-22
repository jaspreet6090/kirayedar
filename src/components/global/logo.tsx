import Image from "next/image";

export default function Logo() {
    return (
        <>
            <Image
                src="/logo-new.png"
                alt="logo"
                width={100}
                priority
                height={100}
                className="w-7 h-7 object-contain object-top"
            />
            <h1 className="font-medium text-lg tracking-wide">kirayedar</h1>
        </>
    );
}