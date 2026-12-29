# Breakeven site: design system

Build to this strictly. Change this file first, then the code.

## Subject, audience, job
Money that has to add up. For the people who sign Bittensor releases, the judges, and miners.
The page has one job: let a visitor play a list of money actions on two versions of the real chain code, in their own browser, and see whether the books balance. About ten seconds, no wallet.

## The one bold idea: the sheet stands on a scale
The working sheet stands on a beam. Books balance: it is dead level. Books are out: the sheet tips, up to 3 degrees, towards the side that is short, and a slip comes up at its corner with the verdict in one sentence. Nothing else on the site moves that much.
Reduced motion: the sheet never moves; the beam line alone is drawn at the new angle.

## Colour (accountant's columnar pad and its inks)
| Name | Hex | Use |
|---|---|---|
| Pad | #DCE8DD | page background |
| Sheet | #FBFDFB | the working surfaces, always with a 1.5 px ink outline and a flat offset shadow |
| Band | #EAF2EA | the heading strip of a table or list |
| Ink | #14342B | text, outlines, the beam |
| Rule | #9DBBA6 | column and row lines |
| Red ink, blush | #B0182B, #FBE8EA | only money that does not add up: the row, its lines and the slip. Never a button, never decoration |
| Brass | #D9A520 | the play button, the coins, and a mistake somebody was paid for; #E6B431 when pointed at |
| Marked | #C3DAC8 | digits that differ between two releases |
| Paper, edge | #FFFFFF, #6F9079 | inside and outline of things that can be changed; a mistake already known is filled with edge |
Text pairs must reach 4.5:1. Colour never carries meaning alone: the words say it too.

## Type
- Familjen Grotesk, 600: headings and the verdict. Sentence case. Largest size 54 px on desktop, 32 px on a phone.
- Atkinson Hyperlegible Next, 400 and 600: everything else, 17 px, tabular figures for money.
- No monospace labels, no all-caps, no middle dots, no arrows on links, no single coloured word in a heading.

## Layout
Left aligned. Money right aligned on the decimal point. One wide column of 1,320 px, split 5 to 8 wherever words stand beside something that works.

    Breakeven                             For keyholders  For miners  Rounds  Code
    Does the money              +------------------------------+-----------------+
    still add up?               | The list, played on both     | 30 of subnet 2's|
    Every release changes...    | Dave borrows [12] TAO ...    | coins went missing
    Compare [ 603 and a copy ]  | wait [8] blocks              +-----------------+
    ( Play the list )           | The books     Release 603  Our copy    |
    Hide a different mistake    | Subnet 2      Adds up      29.9 missing| red row
    You found the mistake...    +----------------------------------------+
                                =====================^===================== the beam

Below it: a real report for keyholders; how a miner earns, five steps beside one real round; the latest rounds, one square for each hidden mistake; ways to cheat; what happens when a list breaks the real code.
Phone: words, play button, sheet with the verdict on top, then the explanation.

## Release choices on the first screen
Real pairs (507 and 508, 600 and 601, 602 and 603) and "603 with a hidden bug", where the visitor's click picks the bug. That one is labelled as ours, never as a real release.

## Content rules
Every number comes from the engine running in the page, the chain, or `evidence/`. "Unavailable" when it cannot be read, never a zero. Everyday words: list, release, books, money.

## Motion (GSAP, Lenis for scrolling)
One tip of the beam and one slip per play, answering the visitor's click. Coins move only if money moved. "How a miner earns" walks through its steps once when it is reached, can be stopped, and stops for good when a step is chosen. Nothing fades in on scroll.

## Checks before it is called done
Lighthouse 100 for accessibility, best practices and SEO; 390, 768 and 1440 px with no sideways scroll; keyboard only; reduced motion; first result in about ten seconds on this laptop.

## Parts taken from 21st.dev
Structure and behaviour. Colours, type and words stay ours.

| Part of the page | Taken from | What we kept |
|---|---|---|
| First screen | [Cronitor, hero](https://21st.dev/community/sites?site=cronitor.io&section=02-section) | Words and buttons left, the working product right in a dark outline with grouped rows; the failing row crossed by red lines; an alert at the corner, half outside the frame. Built from its public picture |
| Latest rounds | [Warp, hero](https://21st.dev/community/sites?site=www.warp.dev&section=02-section) | A board of small squares, each a real thing with a state; pointing at one says what it is; the key underneath. Built from its code, without its simulated data: every square is a recorded mistake |
| How a miner earns | [LiveKit, how it works](https://21st.dev/community/sites?site=livekit.com&section=05-section) | Numbered steps on the left where only the current one is open, a picture on the right that changes with it. Built from its public picture |
| Ways to cheat | [Comparison Section](https://21st.dev/@mohammadshehadeh/components/comparison-03) | One outlined frame, two headed columns that answer each other |
| The report for people who sign | [Diff Viewer](https://21st.dev/@aadixc0de/components/diff-viewer) | A bar with what is compared, a switch between two views, and a copy button; old and new in two columns; only the changed digits marked; detail folded away until asked for |
| Every choice box | [Select](https://21st.dev/@shugar/components/select-1) | The browser's own menu, for phones and screen readers, with one drawn arrow that looks the same on every system |

Looked at and left out: accordions for "Ways to cheat" (the answers should be readable without a click), number steppers for the amounts (typing is quicker), and dark first screens with one bright accent (they look like everybody else's).

From [React Bits](https://reactbits.dev) we looked at CountUp for Dave's coins and left it out: it counts through amounts nobody ever had, on a page about exact money, and it brings a second animation library beside GSAP.
