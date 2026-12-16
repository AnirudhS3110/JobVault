import axe from 'axe-core'
import { expect } from 'vitest'

interface AxeCheckOptions {
  /**
   * Skip the "all content is inside a landmark" rule. For a Radix menu or dialog, which is rendered in a portal at
   * the end of `body` by design; its names, roles and ARIA are still checked.
   */
  allowOutsideLandmarks?: boolean
}

/**
 * Fails with a readable list when axe finds accessibility violations in `root` (names, roles, ARIA, labels,
 * landmarks, duplicate ids). `color-contrast` is off: jsdom has no layout or computed colours, so the rule cannot
 * give a true answer there. Contrast is covered by the contrast script (docs/DECISIONS.md O2) and the browser check.
 */
export async function expectNoAxeViolations(root: Element = document.body, options: AxeCheckOptions = {}): Promise<void> {
  const results = await axe.run(root, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: !options.allowOutsideLandmarks },
    },
  })

  const report = results.violations.map((violation) => {
    const targets = violation.nodes.map((node) => `    ${node.target.join(' ')}`).join('\n')
    return `${violation.id} (${violation.impact ?? 'unknown impact'}): ${violation.help}\n${targets}`
  })

  expect(report, 'accessibility violations').toEqual([])
}
