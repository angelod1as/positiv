import { type KnownException } from '../utils/accessibility'

// WCAG 2.2 AA violations that already existed when the check started (WEB-139).
// This list may only shrink: the check fails when an entry stops happening, so
// fixing one means deleting its line. Never add to it to make a build pass.
// An entry excuses its rule on the whole page at that viewport, so a new
// element breaking the same rule there goes unnoticed while the entry stands.
export const accessibilityKnownExceptions: readonly KnownException[] = []
