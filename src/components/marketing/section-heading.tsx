export function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mb-8 max-w-2xl">
      <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{eyebrow}</p>
      <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">{title}</h2>
      {text && <p className="mt-3 text-muted-foreground">{text}</p>}
    </div>
  );
}
