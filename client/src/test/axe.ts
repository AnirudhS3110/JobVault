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

  // axe's page-level rules (a level-one heading, one main landmark) are skipped when it is not run on the whole
  // document, which jsdom cannot do usefully (no `lang`, no title). The real-browser sweep of Stage 9b found a page
  // without an `h1` that way, so a whole page (root = body) is checked for exactly one of each here.
  if (root === document.body) {
    const headings = document.querySelectorAll('h1').length
    const mains = document.querySelectorAll('main').length
    if (headings !== 1) report.push(`page-has-heading-one: the page has ${headings} level-one headings, expected exactly 1`)
    if (mains !== 1) report.push(`landmark-one-main: the page has ${mains} main landmarks, expected exactly 1`)
  }

  expect(report, 'accessibility violations').toEqual([])
}
