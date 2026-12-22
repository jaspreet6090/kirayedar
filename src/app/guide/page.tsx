import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  LuBedDouble,
  LuBellRing,
  LuBuilding2,
  LuCalendarClock,
  LuChevronDown,
  LuFileText,
  LuMegaphone,
  LuNotebookPen,
  LuQrCode,
  LuReceiptText,
  LuShieldCheck,
  LuSmartphone,
  LuSparkles,
  LuUserCheck,
  LuUsers,
  LuUtensils,
  LuWallet,
} from "react-icons/lu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import GuideCta from "./_components/guide-cta";

export const metadata: Metadata = {
  title: "Owner Guide · Kirayedar",
  description:
    "Why hostel, PG and flat owners use Kirayedar, what it does, and how to get started in five steps.",
};

const sections = [
  { id: "why", label: "Why Kirayedar" },
  { id: "features", label: "Features" },
  { id: "get-started", label: "Get started" },
  { id: "rent", label: "How rent works" },
  { id: "team", label: "Staff & tenants" },
  { id: "faq", label: "FAQ" },
];

const reasons: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <LuNotebookPen />,
    title: "No more registers or spreadsheets",
    text: "Every tenant, bed, payment and expense is in one place, and it stays correct when your staff change.",
  },
  {
    icon: <LuCalendarClock />,
    title: "Rent is charged for you",
    text: "Each tenant's monthly rent is added automatically on their own rent day. You don't have to remember who is due when.",
  },
  {
    icon: <LuWallet />,
    title: "Know exactly who owes what",
    text: "See every tenant's balance (Paid, Partial or Pending) and send rent reminders by email in one click.",
  },
  {
    icon: <LuBedDouble />,
    title: "Vacant beds at a glance",
    text: "Occupancy updates as tenants check in and out, floor by floor and room by room, so empty beds don't stay empty.",
  },
  {
    icon: <LuShieldCheck />,
    title: "Staff help without your password",
    text: "Give each warden their own login and choose what they can see or change, property by property.",
  },
  {
    icon: <LuFileText />,
    title: "Accounts ready when you need them",
    text: "Income, expenses and outstanding dues for any period, emailed to you as a PDF statement.",
  },
];

const features: { icon: ReactNode; title: string; points: string[] }[] = [
  {
    icon: <LuBuilding2 />,
    title: "Properties & layout",
    points: ["Hostels, PGs, flats and shopping complexes", "Floors, rooms and beds with rent per bed", "Room photos and live occupancy"],
  },
  {
    icon: <LuUsers />,
    title: "Guests",
    points: ["Check a tenant in on any free bed", "ID documents and signed agreements", "Advance bookings and check-out"],
  },
  {
    icon: <LuReceiptText />,
    title: "Rent & dues",
    points: ["Automatic monthly rent", "Extra charges such as electricity or fines", "Each tenant's passbook of charges and payments"],
  },
  {
    icon: <LuWallet />,
    title: "Expenses & finance",
    points: ["Expenses with bill photos", "Other income by category", "PDF statements by email"],
  },
  {
    icon: <LuSparkles />,
    title: "Dashboard & AI insights",
    points: ["Collections, dues, deposits and occupancy", "All properties or one at a time", "AI summary of what needs attention"],
  },
  {
    icon: <LuMegaphone />,
    title: "CRM & announcements",
    points: ["Track enquiries from new leads", "Email announcements to all or selected tenants", "Rent reminders in one click"],
  },
  {
    icon: <LuUtensils />,
    title: "Mess",
    points: ["Weekly menu for every meal", "Veg, non-veg and Jain plan prices", "Public menu page for tenants"],
  },
  {
    icon: <LuQrCode />,
    title: "Tenant QR codes",
    points: ["A QR code for every bed", "Tenants check their own dues and payments", "No app for tenants to install"],
  },
  {
    icon: <LuBellRing />,
    title: "Notifications",
    points: ["Check-ins, check-outs and payments", "New charges and expenses", "Unread count in the header"],
  },
];

const steps: { title: string; text: string; where: string }[] = [
  {
    title: "Create your account",
    text: "Sign up with your name, phone number, email and a password, then enter the 6-digit code we email you.",
    where: "Create your account → check your email",
  },
  {
    title: "Add your property",
    text: "Give it a name, type (Hostel, PG, Flat or Shopping Complex) and address. Add more properties any time.",
    where: "Properties → Add Property",
  },
  {
    title: "Build the layout",
    text: "Add floors, then rooms on each floor, then beds in each room with their monthly rent.",
    where: "Property → Add Floor → Add Room",
  },
  {
    title: "Check in your guests",
    text: "Open a free bed and add the tenant: name, phone, rent day, security deposit and anything paid today.",
    where: "Room → free bed → Assign Tenants",
  },
  {
    title: "Let it run",
    text: "Rent is charged on each rent day. Record payments as they come in, add extra charges, send reminders, and invite wardens to help.",
    where: "Guest page · Financial · Settings → Roles",
  },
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

const faqs: { q: string; a: string }[] = [
  {
    q: "Do I need to install anything?",
    a: "No. Kirayedar runs in the browser on your phone, tablet or laptop. Your tenants don't install anything either: they scan the QR code on their bed.",
  },
  {
    q: "Can I manage more than one property?",
    a: "Yes. Add as many properties as you run. The dashboard shows all of them together, or one at a time.",
  },
  {
    q: "Is my data private?",
    a: "Each owner sees only their own properties. Wardens see only the properties and sections you give them. Passwords are stored encrypted, and you stay signed in through a secure, browser-only session.",
  },
  {
    q: "How do my staff use it?",
    a: "Go to Settings → Roles and add a warden with their email. Choose what they can view or change for that property. They get their own login, and you can remove their access at any time.",
  },
  {
    q: "What do tenants see when they scan the QR code?",
    a: "Their bed and stay details, the mess menu, and their last three months of charges and payments. They confirm the last four digits of their phone number first, so others can't see their details.",
  },
  {
    q: "I already track tenants in a register. How do I switch?",
    a: "Add your property layout, then check in your current tenants on their beds with their rent day and deposit. Add any amount they already owe as a charge on their guest page, and their balance starts out correct.",
  },
  {
    q: "Can I get my accounts for a month or a year?",
    a: "Yes. From Financial, choose a date range and Kirayedar emails you a PDF statement of payments, other income and expenses. You can also get a PDF of all outstanding dues.",
  },
];

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mb-8 max-w-2xl">
      <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{eyebrow}</p>
      <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">{title}</h2>
      {text && <p className="mt-3 text-muted-foreground">{text}</p>}
    </div>
  );
}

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
