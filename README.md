# Financial statement practice

A browser app that generates a year of journal entries for a fictional company so you can practice preparing an income statement, a classified balance sheet, and a statement of cash flows (indirect method).

## Use it

Open `index.html` in a browser. No build step or server is needed.

1. Choose a difficulty and select **Generate new problem**.
2. Work from the beginning balances, the journal entries, and the additional information.
3. On each worksheet tab, choose the line item for every empty row from its dropdown and enter the amount. Within a section, lines can go in any order, and each dropdown includes some choices that don't belong. On Basic and Intermediate, each section has exactly as many rows as it needs. On Advanced, each section starts with one row, and you use **+ Add line** (and × to remove one) to decide how many it needs. Then select **Check answers**.

4. When all three statements are correct (each tab shows a ✓), select **Create report** to see the finished income statement, balance sheet, and statement of cash flows as one formatted report. You can print it, save it as a PDF from the print dialog, or download it as a standalone HTML file. Changing an answer after it's marked correct locks the report again until you recheck it.

Each problem has a number (also saved in the page URL), so you can reload or share the same problem.

| Difficulty | What's included |
| --- | --- |
| Basic | Service company; all adjusting entries are given |
| Intermediate | Merchandising company with inventory, notes payable, and interest; all adjusting entries are given |
| Advanced | Adds an equipment sale (gain or loss) and a noncash note-for-equipment purchase; you write the adjusting entries from narrative descriptions and decide how many lines each statement section needs |

## Files

- `js/generator.js` builds the company, beginning balances, transactions, and adjustments from a seeded random number generator.
- `js/statements.js` builds the answer keys for all three statements.
- `js/report.js` formats the completed statements as a printable, downloadable report.
- `js/ui.js` renders the problem and grades the worksheets.
- `css/styles.css` holds the styles, which use the UC Santa Cruz brand colors (blue #003c6c, gold #fdc700) and Roboto.
- `tests/verify.js` generates 9,000 problems and checks that each balance sheet balances, that cash never goes negative, and that the indirect-method cash flows match the cash actually recorded in the journal.

Run the test with `node tests/verify.js`.

## Style

Text follows the [UC Santa Cruz editorial style guide](https://communications.ucsc.edu/brand-overview/editorial/editorial-style-guide/): sentence-case headings, the serial comma, closed em dashes, and AP month abbreviations (Jan., Feb., Aug., Sept., Oct., Nov., Dec.).
