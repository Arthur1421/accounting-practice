/*
 * Financial statement report: formats the three completed statements as a
 * clean document that can be shown on the page, printed, or downloaded as
 * a standalone HTML file.
 */
(function (root) {
  'use strict';

  const FSP = root.FSP;

  // Self-contained styles so a downloaded report looks the same as on the page.
  const REPORT_CSS = `
.fs-report { font-family: 'Roboto', system-ui, -apple-system, 'Segoe UI', sans-serif; color: #1d2733; line-height: 1.45; max-width: 760px; margin: 0 auto; }
.fs-cover { border-top: 6px solid #fdc700; background: #003c6c; color: #fff; padding: 28px 32px; margin-bottom: 28px; }
.fs-cover p { margin: 0; }
.fs-cover .fs-eyebrow { color: #fdc700; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.85rem; margin-bottom: 4px; }
.fs-cover h2 { margin: 0 0 6px; font-size: 1.9rem; color: #fff; }
.fs-cover .fs-meta { margin-top: 10px; font-size: 0.9rem; opacity: 0.85; }
.fs-statement { margin: 0 0 36px; }
.fs-statement header { text-align: center; margin-bottom: 12px; }
.fs-statement header p { margin: 0; }
.fs-statement header h3 { margin: 2px 0; font-size: 1.2rem; color: #003c6c; }
.fs-statement table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.fs-statement td { padding: 4px 8px; vertical-align: bottom; }
.fs-statement td.num { text-align: right; white-space: nowrap; width: 9rem; }
.fs-statement thead td { border-bottom: 2px solid #003c6c; padding: 0; }
.fs-statement .r-heading td { font-weight: 700; color: #003c6c; padding-top: 12px; }
.fs-statement .r-subtotal td { font-weight: 500; }
.fs-statement .r-subtotal td.num { border-top: 1px solid #1d2733; }
.fs-statement .r-total td { font-weight: 700; }
.fs-statement .r-total td.num { border-top: 1px solid #1d2733; border-bottom: 3px double #1d2733; }
.fs-statement .indent-1 td:first-child { padding-left: 26px; }
.fs-statement .indent-2 td:first-child { padding-left: 46px; }
.fs-footer { color: #55606b; font-size: 0.85rem; border-top: 1px solid #d8dde3; padding-top: 10px; }
@media print {
  .fs-cover { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .fs-statement { break-inside: avoid; }
  .fs-statement + .fs-statement { break-before: page; }
}`;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function statementMarkup(problem, st) {
    const rows = st.rows.map((row) => {
      const indent = `indent-${row.indent || 0}`;
      if (row.kind === 'heading') {
        return `<tr class="r-heading ${indent}"><td colspan="2">${esc(row.label)}</td></tr>`;
      }
      return `<tr class="r-${row.kind} ${indent}"><td>${esc(row.label)}</td><td class="num">${esc(FSP.money(row.amount))}</td></tr>`;
    }).join('');
    return `<section class="fs-statement">
      <header>
        <p>${esc(problem.company.name)}</p>
        <h3>${esc(st.title)}</h3>
        <p>${esc(st.period)}</p>
      </header>
      <table><thead><tr><td></td><td></td></tr></thead><tbody>${rows}</tbody></table>
    </section>`;
  }

  function reportMarkup(problem, statements, prepared) {
    return `<article class="fs-report">
      <header class="fs-cover">
        <p class="fs-eyebrow">Financial statements</p>
        <h2>${esc(problem.company.name)}</h2>
        <p>For the year ended Dec. 31, ${problem.year}</p>
        <p class="fs-meta">Prepared ${esc(FSP.formatDate(prepared))} · ${esc(problem.levelLabel)} problem number ${problem.seed}</p>
      </header>
      ${['income', 'balance', 'cashflow'].map((key) => statementMarkup(problem, statements[key])).join('')}
      <p class="fs-footer">This company and its transactions are fictional and were generated for accounting practice.</p>
    </article>`;
  }

  function reportDocument(problem, statements, prepared) {
    const title = `${problem.company.name} financial statements, ${problem.year}`;
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap">
<style>body { margin: 0; padding: 24px 16px; background: #fff; }${REPORT_CSS}</style>
</head>
<body>
${reportMarkup(problem, statements, prepared)}
</body>
</html>`;
  }

  function reportFileName(problem) {
    const slug = problem.company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `${slug}-financial-statements-${problem.year}.html`;
  }

  root.FSP = Object.assign(root.FSP || {}, { REPORT_CSS, reportMarkup, reportDocument, reportFileName });
})(typeof window !== 'undefined' ? window : globalThis);
