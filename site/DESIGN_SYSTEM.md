# Breakeven site: design system

Build to this strictly. Change this file first, then the code.

## Subject, audience, job
Money that has to add up. For the people who sign Bittensor releases, the judges, and miners.
The page has one job: let a visitor play a list of money actions on two versions of the real chain code, in their own browser, and see whether the books balance. About ten seconds, no wallet.

## The one bold idea: the page is the scale
Everything above the fold sits on one beam. Books balance: the page is dead level. Books are out: the whole page tips, up to 3 degrees, towards the side that is short, and stays tipped until the visitor changes the release. Nothing else on the site is allowed to show off.
Reduced motion: the page never moves; the beam line alone is drawn at the new angle.

## Colour (accountant's columnar pad and its inks)
| Name | Hex | Use |
|---|---|---|
| Pad | #DCE8DD | page background |
| Sheet | #F4F8F3 | the working surface |
| Ink | #14342B | text, the beam |
| Rule | #9DBBA6 | column lines, only between columns of money |
| Red ink | #B0182B | only money that does not add up. Never a button, never decoration |
| Brass | #D9A520 | the play button and the coins; #E6B431 when pointed at |
| Marked | #C3DAC8 | digits that differ between two releases |
| Paper, edge | #FFFFFF, #6F9079 | inside and outline of things that can be changed |
Text pairs must reach 4.5:1. Red ink never carries meaning alone: the words say it too.

## Type
- Familjen Grotesk, 600: headings and the result sentence. Sentence case. Largest size 40 px on desktop, 28 px on a phone.
- Atkinson Hyperlegible Next, 400 and 600: everything else, 17 px, tabular figures for money.
- No monospace labels, no all-caps, no middle dots, no arrows on links, no single coloured word in a heading.

## Layout
Left aligned. Money right aligned on the decimal point.

    Breakeven                                Report   Rounds   For miners
    -----------------------------------------------------------------------
    Dave  locks [ 9 ] on subnet [2]      |          Old release  New release
    wait [ 7 ] blocks                    |  Dave       997,097    997,097
    + add an action                      |  Eve        ...
                                         |
    Play on  [600 and 601 v]  ( Play )   |  Dave pays 0.00004375 more.
    ===============================^=======================================
                          the beam: tips when books are out

Phone: list, play button, beam, result, then the table.

Below the beam: a real one-page report; the last round on the test network, read live; how a round works, five steps because it is a sequence; what it costs and who pays; how to mine and validate.

## Release choices on the first screen
Real pairs (507 and 508, 600 and 601, 602 and 603) and "603 with a hidden bug", where the visitor's click picks the bug. That one is labelled as ours, never as a real release.

## Content rules
Every number comes from the engine running in the page, the chain, or `evidence/`. "Unavailable" when it cannot be read, never a zero. Everyday words: list, release, books, money.

## Motion (GSAP, Lenis for scrolling)
One tip of the beam per play, answering the visitor's click. Coins move only if money moved. Nothing fades in on scroll.

## Checks before it is called done
Lighthouse 100 for accessibility, best practices and SEO; 390, 768 and 1440 px with no sideways scroll; keyboard only; reduced motion; first result in about ten seconds on this laptop.

## Parts taken from 21st.dev
Structure and behaviour only. Colours, type and spacing stay ours.

| Part of the page | Taken from | What we kept |
|---|---|---|
| The report for people who sign | [Diff Viewer](https://21st.dev/@aadixc0de/components/diff-viewer) | A bar with what is compared, a switch between two views, and a copy button; old and new in two columns; only the changed digits marked; detail folded away until asked for |
| Every choice box | [Select](https://21st.dev/@shugar/components/select-1) | The browser's own menu, for phones and screen readers, with one drawn arrow that looks the same on every system |

Looked at and left out: accordions for "Ways to cheat" (the answers should be readable without a click), number steppers for the amounts (typing is quicker), and card or badge tables for the rounds (counts are enough).

From [React Bits](https://reactbits.dev) we looked at CountUp for Dave's coins and left it out: it counts through amounts nobody ever had, on a page about exact money, and it brings a second animation library beside GSAP.
