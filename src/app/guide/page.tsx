import type { Metadata } from "next";
import {
  LuChevronDown,
  LuQrCode,
  LuSmartphone,
  LuUserCheck,
} from "react-icons/lu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import GuideCta from "./_components/guide-cta";
import { SectionHeading } from "@/components/marketing/section-heading";
import { faqs, features, reasons, steps } from "@/content/owner-guide";

export const metadata: Metadata = {
  title: "Owner Guide: run your hostel or PG step by step",
  description:
    "A step-by-step guide for hostel, PG and flat owners: add your property, check in tenants, collect rent automatically, track dues and expenses, and add staff.",
  alternates: { canonical: "/guide" },
  openGraph: {
    type: "article",
    siteName: "Kirayedar",
    locale: "en_IN",
    url: "/guide",
    title: "Kirayedar Owner Guide: run your hostel or PG step by step",
    description:
      "Add your property, check in tenants, collect rent automatically, track dues and expenses, and add staff.",
  },
};

const sections = [
  { id: "why", label: "Why Kirayedar" },
  { id: "features", label: "Features" },
  { id: "get-started", label: "Get started" },
  { id: "rent", label: "How rent works" },
  { id: "team", label: "Staff & tenants" },
  { id: "faq", label: "FAQ" },
];

const rentRules: { title: string; text: string }[] = [
  {
    title: "Monthly rent is automatic",
    text: "Every morning Kirayedar adds the month's rent for tenants whose rent day is today. If a day is ever missed, it catches up the next morning. Nothing is charged twice.",
  },
  {
    title: "Balance = charges − payments",
    text: "A tenant's balance is everything charged (rent, electricity, fines…) minus everything they've paid. Unpaid amounts carry forward to the next month.",
  },
  {
    title: "Deposits are kept separate",
    text: "The security deposit never quietly reduces the rent owed. At check-out you can choose to settle the remaining balance from the deposit.",
  },
  {
    title: "Mistakes are easy to fix",
    text: "Edit or delete a payment, or remove a charge added by mistake. Balances recalculate straight away.",
  },
];

const statuses = [
  { label: "Paid", text: "Nothing owed (or paid in advance)." },
  { label: "Partial", text: "Something paid this cycle, some still owed." },
  { label: "Pending", text: "Nothing paid yet this cycle." },
];

export default function GuidePage() {
  return (
    <div className="pb-20">
      {/* Hero */}
      <section className="border-b bg-muted/40">
        <div className="container py-14 sm:py-20">
          <Badge variant="outline" className="mb-5">
            Owner Guide
          </Badge>
          <h1 className="max-w-3xl text-4xl sm:text-5xl font-bold tracking-tight text-balance">
            Run your hostel, PG or flats from one screen
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground text-pretty">
            Kirayedar keeps your beds, tenants, rent, expenses and staff in one place. Rent is charged automatically on
            each tenant&apos;s rent day, so you always know who has paid, who owes, and which beds are free.
          </p>
          <GuideCta className="mt-8" />
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <LuSmartphone className="size-4 shrink-0" />
            Works in any browser on phone, tablet or laptop. Nothing to install.
          </p>
        </div>
      </section>

      {/* On-page navigation */}
      <nav aria-label="Guide sections" className="border-b">
        <div className="container flex gap-2 overflow-x-auto py-3">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="shrink-0 rounded-full border px-3 py-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              {s.label}
            </a>
          ))}
        </div>
      </nav>

      {/* Why */}
      <section id="why" className="container scroll-mt-20 pt-16">
        <SectionHeading
          eyebrow="Why Kirayedar"
          title="Spend less time chasing rent and more time running your property"
          text="Built for owners who manage many beds, many tenants and a small team."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((r) => (
            <Card key={r.title} className="gap-3">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground [&>svg]:size-5">
                  {r.icon}
                </div>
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
      <section id="features" className="container scroll-mt-20 pt-20">
        <SectionHeading
          eyebrow="Features"
          title="Everything a property owner needs"
          text="Open any property from the sidebar and every section below is one click away."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="gap-3">
              <CardHeader className="flex flex-row items-center gap-3">
                <span className="text-muted-foreground [&>svg]:size-5">{f.icon}</span>
                <CardTitle className="text-base">{f.title}</CardTitle>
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

      {/* Get started */}
      <section id="get-started" className="container scroll-mt-20 pt-20">
        <SectionHeading
          eyebrow="Get started"
          title="Up and running in five steps"
          text="Start with one property. You can add more floors, rooms, tenants and properties any time."
        />
        <ol className="grid gap-4 lg:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-xl border bg-card p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
              <p className="mt-4 text-xs font-medium text-foreground/80">{s.where}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* How rent works */}
      <section id="rent" className="container scroll-mt-20 pt-20">
        <SectionHeading
          eyebrow="How rent works"
          title="Clear numbers you can trust"
          text="The same simple rules apply to every tenant, so balances always add up."
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="grid gap-4 sm:grid-cols-2">
            {rentRules.map((r) => (
              <div key={r.title} className="rounded-xl border p-5">
                <h3 className="font-semibold">{r.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{r.text}</p>
              </div>
            ))}
          </div>
          <Card className="gap-4">
            <CardHeader>
              <CardTitle className="text-base">Payment status</CardTitle>
              <CardDescription>Shown next to every tenant</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {statuses.map((s) => (
                <div key={s.label} className="flex items-start gap-3">
                  <Badge variant={s.label === "Paid" ? "default" : s.label === "Partial" ? "secondary" : "outline"} className="w-16 justify-center">
                    {s.label}
                  </Badge>
                  <p className="text-sm text-muted-foreground">{s.text}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Staff and tenants */}
      <section id="team" className="container scroll-mt-20 pt-20">
        <SectionHeading eyebrow="Staff & tenants" title="Share the work, not your password" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="gap-3">
            <CardHeader className="flex flex-row items-center gap-3">
              <LuUserCheck className="size-5 text-muted-foreground" />
              <CardTitle className="text-base">For your wardens</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Add a warden from Settings → Roles. They get an email explaining how to sign in with their own login.</p>
              <p>
                Choose, for each property, which sections they can view or change: guests, payments, expenses, mess and
                more. Only you can add properties or manage staff.
              </p>
            </CardContent>
          </Card>
          <Card className="gap-3">
            <CardHeader className="flex flex-row items-center gap-3">
              <LuQrCode className="size-5 text-muted-foreground" />
              <CardTitle className="text-base">For your tenants</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Print the QR codes from Settings → Beds QR and stick one on each bed.</p>
              <p>
                Tenants scan it to see their stay, this week&apos;s mess menu and their recent payments. That means fewer
                &ldquo;how much do I owe?&rdquo; calls for you.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="container scroll-mt-20 pt-20">
        <SectionHeading eyebrow="FAQ" title="Common questions" />
        <div className="max-w-3xl divide-y rounded-xl border">
          {faqs.map((f) => (
            <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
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
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Ready to take control of your property?</h2>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Set up your first property today. Your tenants, rent and accounts will be in one place from day one.
          </p>
          <GuideCta className="mt-6" />
        </div>
      </section>
    </div>
  );
}
