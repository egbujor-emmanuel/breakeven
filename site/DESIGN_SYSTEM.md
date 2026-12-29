# Breakeven site: design system

Build to this strictly. Change this file first, then the code.

## Subject, audience, job
Money that has to add up. For the people who sign Bittensor releases, the judges, and miners.
The page has one job: let a visitor play a list of money actions on two versions of the real chain code, in their own browser, and see whether the books balance. About ten seconds, no wallet.

## Where the design comes from
The whole page follows one full template from 21st.dev: [Isometric Portfolio Template](https://21st.dev/@kedhareswer/templates/isometric-portfolio-template) by Kedhareswer Naidu, MIT licence (`THIRD_PARTY.md`). It was picked out of about sixty because its central idea is a measuring line that shows how far one block stands from the others.

| In the template | Here |
|---|---|
| A name as a 3D solid whose letters can be pulled up and are measured | BREAK over EVEN. Level when the books balance; a block stands up for the amount that is out, and the line gives that amount |
| The name folds flat into the header while scrolling and stands up again at the end | The same |
| Each project cut into a finished half and a drawn half | The books and the reports: old release on white, new release on solid blue. The new half is only hatched until the list has been played |
| One screen pulled apart into layers | One real round as five sheets |
| A year of squares with a sliding measure | Our rounds, one square for each hidden mistake. The measure adds up what it covers |
| Title block | Network, who runs it, safety, credit |
| Ink and blueprint papers | The same |

## Colour
| Name | White paper | Blueprint | Use |
|---|---|---|---|
| Paper | #FFFFFF | #12338F | background and every surface |
| Ink | #14161C | #E9EFFF | text and drawing |
| Dim | #59606F | #B9C8F4 | second voice, column names |
| Rule, faint | #D5D9E2, #AEB5C4 | #3A58B0, #7F97DC | dividers, empty squares |
| Hot | #1F43FF | #FFFFFF | the newer code, the amount that is out, the button, a mistake somebody was paid for |
Text pairs reach 4.5:1 on both papers. Colour never carries meaning alone: the words say it too.

## Type
Spline Sans, 400 and 500. Headings are 500, tight, sentence case, at most 72 px on the first screen and 48 px below it. Text 17 px, 16 px on a phone. Tabular figures.
No monospace labels, no all-caps apart from the drawn word, no middle dots, no arrows on links, no single coloured word in a heading.

## Layout
Square corners, one-pixel lines, no shadows, no cards. The word runs up the diagonal, so the question sits top left and the button bottom right.

    Breakeven                     Keyholders  Miners  Rounds  Code  Blueprint
    Does the money                           __K
       still add up?                    __A_/ N
                                   __E_/  E/
                              __R_/   V/ ------+
                          B_/    E/            | 29.999999892 missing
                                                About 30 of subnet 2's coins went missing.
    The raised block is the amount...           [Play it again]  See both sets of books

Then the working sheet, a real report for keyholders, how a miner earns, the rounds, ways to cheat, and the closing block.
Phone: question, word, answer, full-width button.

## Content rules
Every number comes from the engine running in the page, the chain, or `evidence/`. "Unavailable" when it cannot be read, never a zero. Everyday words: list, release, books, money. The made-up mistakes are always labelled as ours.

## Motion
The word is drawn once when the page opens. After that it only answers: blocks ripple while the code is playing, a block rises for the amount that is out, a pulled block goes back when it is let go. The blue half of the sheet is drawn across when the answer arrives. The rounds measure opens once. Lenis scrolls. Reduced motion: everything is shown in its final state.

## Checks before it is called done
Lighthouse 100 for accessibility, best practices and SEO; axe on both papers; 390, 768 and 1440 px with no sideways scroll; keyboard only; reduced motion; first result in about ten seconds.
