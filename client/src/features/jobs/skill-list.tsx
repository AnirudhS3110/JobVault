/** Skills as small plain chips. `max` shows the first few and "+N" for the rest (the list row); the detail shows all. */
export function SkillList({ skills, max }: { skills: readonly string[]; max?: number }) {
  if (skills.length === 0) return null
  const shown = max === undefined ? skills : skills.slice(0, max)
  const hidden = skills.length - shown.length

  return (
    <ul aria-label="Skills" className="flex flex-wrap gap-1.5">
      {shown.map((skill) => (
        <li key={skill} className="max-w-full truncate rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
          {skill}
        </li>
      ))}
      {hidden > 0 && <li className="px-1 py-0.5 text-xs text-muted-foreground">+{hidden} more</li>}
    </ul>
  )
}
