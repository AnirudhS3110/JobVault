interface StatCardProps {
  label: string
  value: number
  /** The definition of the number, always visible so nobody has to guess what is counted. */
  caption: string
}

/**
 * One of the four numbers. It is a cell of a single ruled panel (see `DashboardPage`), not a card of its own,
 * and belongs inside a `dl`: the label is the term, the number and the caption are its description.
 */
export function StatCard({ label, value, caption }: StatCardProps) {
  return (
    <div className="flex flex-col gap-1 bg-card p-4">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="text-3xl leading-tight font-semibold tabular-nums">{value}</dd>
      <dd className="text-sm text-muted-foreground">{caption}</dd>
    </div>
  )
}
