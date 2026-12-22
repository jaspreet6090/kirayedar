import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight, LuBuilding, LuBuilding2, LuChevronDown, LuHotel, LuHouse, LuSmartphone } from "react-icons/lu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import GuideCta from "@/app/guide/_components/guide-cta";
import { SectionHeading } from "@/components/marketing/section-heading";
import RedirectIfSignedIn from "@/components/marketing/redirect-if-signed-in";
import { JsonLd } from "@/components/seo/json-ld";
import { faqs, features, reasons, steps } from "@/content/owner-guide";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

const audiences = [
  {
    icon: <LuHotel />,
    title: "Hostels",
    text: "Floors, rooms and beds with rent per bed, live occupancy and a QR code on every bed.",
  },
  {
    icon: <LuHouse />,
    title: "PGs (paying guest)",
    text: "A rent day for each tenant, deposits kept separate, and a mess menu with veg, non-veg and Jain plans.",
  },
  {
    icon: <LuBuilding />,
    title: "Flats & co-living",
    text: "Each tenant's monthly rent, electricity and other charges, with unpaid amounts carried forward.",
  },
  {
    icon: <LuBuilding2 />,
    title: "Shopping complexes",
    text: "Floors and units with their tenants, monthly rent, extra charges and outstanding dues.",
  },
];

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Hostel and PG management",
    operatingSystem: "Web browser",
    inLanguage: "en-IN",
    featureList: features.map((f) => f.title),
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default function HomePage() {
  return (
    <div className="pb-20">
      <RedirectIfSignedIn />
      <JsonLd data={structuredData} />

      {/* Hero */}
      <section className="border-b bg-muted/40">
        <div className="container py-16 sm:py-24">
          <Badge variant="outline" className="mb-5">
            For hostels, PGs and flats
          </Badge>
          <h1 className="max-w-4xl text-4xl sm:text-6xl font-bold tracking-tight text-balance">
            Hostel &amp; PG management software that does the rent work for you
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground text-pretty">
            {SITE_NAME} keeps your beds, tenants, rent, deposits, expenses and staff in one place. Monthly rent is
            charged automatically on each tenant&apos;s rent day, so you always know who has paid, who owes and which
            beds are free.
          </p>
          <GuideCta className="mt-8" />
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <LuSmartphone className="size-4 shrink-0" />
            Works in any browser on phone, tablet or laptop. Nothing to install.
          </p>
        </div>
      </section>

      {/* Who it's for */}
      <section className="container pt-16">
        <SectionHeading
          eyebrow="Built for"
          title="One app for every kind of rental property"
          text="Add each property with its floors, rooms and beds, then manage them together or one at a time."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map((a) => (
            <Card key={a.title} className="gap-3">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground [&>svg]:size-5">
                  {a.icon}
                </div>
                <CardTitle className="text-base">{a.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{a.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="container pt-20">
        <SectionHeading
          eyebrow={`Why ${SITE_NAME}`}
          title="Stop chasing rent in registers and spreadsheets"
          text="Built for owners who manage many beds, many tenants and a small team."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((r) => (
            <Card key={r.title} className="gap-3">
              <CardHeader className="flex flex-row items-center gap-3">
                <span className="text-muted-foreground [&>svg]:size-5">{r.icon}</span>
                <CardTitle className="text-base">{r.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{r.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="container pt-20">
        <SectionHeading
          eyebrow="Features"
          title="Everything you need to run a hostel or PG"
          text="Rent and dues, guests, expenses, staff, mess and tenant self-service in one dashboard."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="gap-3">
              <CardHeader className="flex flex-row items-center gap-3">
                <span className="text-muted-foreground [&>svg]:size-5">{f.icon}</span>
                <h3 className="font-semibold leading-none">{f.title}</h3>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-muted-foreground">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" />
                      {p}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container pt-20">
        <SectionHeading
          eyebrow="How it works"
          title="Set up your property in five steps"
          text="Start with one property. Add more floors, rooms, tenants and properties any time."
        />
        <ol className="grid gap-4 lg:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-xl border bg-card p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
        <Link
          href="/guide"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
        >
          Read the full Owner Guide <LuArrowRight className="size-4" />
        </Link>
      </section>

      {/* FAQ */}
      <section className="container pt-20">
        <SectionHeading eyebrow="FAQ" title="Questions owners ask" />
        <div className="max-w-3xl divide-y rounded-xl border">
          {faqs.map((f) => (
            <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                <h3 className="text-base font-medium">{f.q}</h3>
                <LuChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="container pt-20">
        <div className="rounded-2xl border bg-muted/40 px-6 py-10 sm:px-10 sm:py-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Run your property from one screen</h2>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Set up your first property today. Your tenants, rent and accounts will be in one place from day one.
          </p>
          <GuideCta className="mt-6" />
        </div>
      </section>
    </div>
  );
}
