# UI work handoff

Continue this UI iteration after the owner merges the top-bar/menu PR. Read AGENTS.md first, fetch origin, and start the next task branch from the latest origin/main. The owner reviews and merges PRs manually.

## Agreed interaction

- Work through the owner's UI comments interactively, one at a time. Keep changes quick and defer test runs between comments. Run the full checks before the next PR.
- The shared page bar stays at the top while scrolling. PodyGuard sits on the left; the burger sits immediately left of the theme switcher.
- Keep profile/playgroups, language, feedback, tools, developer mode, wake demo, recent events and ongoing-game recovery inside the burger. Ongoing games retain resume/cancel controls.
- Do not add a Main menu item to the burger. Use breadcrumbs on destination pages; game-setup breadcrumbs keep their setup state.
- The bar's horizontal lower line joins a rounded control section. Its top-right and both bottom corners share a radius, with tight spacing below the controls. Both background sections connect without a seam; retain the rounded upper-left title corner.
- Local builds show Local development. Deployed builds retain the release-tag version. Do not edit the baseline VERSION file.
- A fresh home load starts with Quick game, Host event and Scan QR unselected. Choosing a path reveals format, then rules/mode or Limited format, then the remaining setup. Changing an earlier choice collapses later steps. Returning through a setup breadcrumb restores the intentional setup flow.
- The accepted reveal is a fast 220ms fade with a subtle scale from 0.985 and a 12px downward slide. Keep full element height throughout; no height animation, unfolding or bounce. Respect reduced-motion preferences.
- Limited phase confirmations stay above the seat map so the shared header and breadcrumbs do not push the primary action below the phone viewport.
- The redundant helper paragraph beginning Open a battle screen on this device was removed.

## Implementation map

- apps/web/src/ui/ThemeToggle.tsx: shared page bar and theme control.
- apps/web/src/ui/AppMenu.tsx: burger contents and ongoing-game recovery.
- apps/web/src/ui/PageBreadcrumbs.tsx and GameSetupBreadcrumbs.tsx: page/setup navigation.
- apps/web/src/HomePage.tsx: progressive choices and SlideReveal wrappers.
- apps/web/src/styles.css: connected bar shape and reveal motion.
- docs/DEVELOPER_TESTING.md: checks and isolated demo instructions. Use the existing Node 22 runtime locally; do not install dependencies without the owner's authorization.

This PR is UI polish with a patch release. It does not change API contracts, saved data or database schema. Further UI changes will come from the owner's next comments; do not assume an additional redesign is requested.
