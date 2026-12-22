// Owner-facing product copy shared by the homepage and the Owner Guide.
import type { ReactNode } from "react";
import {
  LuBedDouble,
  LuBellRing,
  LuBuilding2,
  LuCalendarClock,
  LuFileText,
  LuMegaphone,
  LuNotebookPen,
  LuQrCode,
  LuReceiptText,
  LuShieldCheck,
  LuSparkles,
  LuUsers,
  LuUtensils,
  LuWallet,
} from "react-icons/lu";

export const reasons: { icon: ReactNode; title: string; text: string }[] = [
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

export const features: { icon: ReactNode; title: string; points: string[] }[] = [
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

export const steps: { title: string; text: string; where: string }[] = [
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

export const faqs: { q: string; a: string }[] = [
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
