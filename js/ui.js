/*
 * Page controller: renders the generated problem and the three practice
 * worksheets, and grades what the student enters.
 */
(function () {
  'use strict';

  const {
    ACCOUNTS, LEVELS, accountName, generateProblem, buildStatements, formatDate, money,
    REPORT_CSS, reportMarkup, reportDocument, reportFileName,
  } = window.FSP;

  const YEAR = new Date().getFullYear() - 1;
  const $ = (sel) => document.querySelector(sel);

  let problem = null;
  let statements = null;
  let completed = {}; // statement id -> answered fully correctly

  // ---------- Helpers ----------

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function amountCell(n) {
    return n ? esc(money(n)) : '';
  }

  // Accepts "1,234", "$1,234", "-1234", "(1,234)" and "($1,234)".
  function parseAmount(raw) {
    const s = raw.trim();
    if (!s) return null;
    const negative = /^\(.*\)$/.test(s) || /^-/.test(s);
    const digits = s.replace(/[$,()\s-]/g, '');
    if (!/^\d+(\.\d+)?$/.test(digits)) return NaN;
    const n = Math.round(Number(digits));
    return negative ? -n : n;
  }

  function randomSeed() {
    return 100000 + Math.floor(Math.random() * 900000);
  }

  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const seed = parseInt(params.get('problem'), 10);
    const level = params.get('level');
    return {
      seed: Number.isFinite(seed) && seed > 0 ? seed : null,
      level: LEVELS[level] ? level : null,
    };
  }

  function writeHash(seed, level) {
    history.replaceState(null, '', `#level=${level}&problem=${seed}`);
  }

  // ---------- Problem rendering ----------

  function trialBalanceTable(balances, caption) {
    let debits = 0;
    let credits = 0;
    const rows = Object.keys(ACCOUNTS).filter((id) => balances[id]).map((id) => {
      const isDebit = ACCOUNTS[id].normal === 'dr';
      if (isDebit) debits += balances[id]; else credits += balances[id];
      return `<tr>
        <td>${esc(accountName(problem, id))}</td>
        <td class="num">${isDebit ? amountCell(balances[id]) : ''}</td>
        <td class="num">${isDebit ? '' : amountCell(balances[id])}</td>
      </tr>`;
    }).join('');
    return `<div class="table-scroll"><table class="ledger">
      <caption class="sr-only">${esc(caption)}</caption>
      <thead><tr><th scope="col">Account</th><th scope="col" class="num">Debit</th><th scope="col" class="num">Credit</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">Total</th><td class="num">${amountCell(debits)}</td><td class="num">${amountCell(credits)}</td></tr></tfoot>
    </table></div>`;
  }

  function journalBody(entry) {
    const lines = entry.lines.slice().sort((a, b) => (b.dr > 0) - (a.dr > 0));
    const rows = lines.map((l, i) => `<tr>
        <td class="date">${i === 0 ? esc(formatDate(entry.date, false)) : ''}</td>
        <td class="${l.cr ? 'credit-acct' : ''}">${esc(accountName(problem, l.acct))}</td>
        <td class="num">${amountCell(l.dr)}</td>
        <td class="num">${amountCell(l.cr)}</td>
      </tr>`).join('');
    return `<tbody class="entry">${rows}
      <tr class="explain"><td></td><td colspan="3">${esc(entry.desc)}.</td></tr>
    </tbody>`;
  }

  function journalTable(entries, caption, withAdjusting) {
    const head = `<thead><tr><th scope="col">Date</th><th scope="col">Account and explanation</th>
      <th scope="col" class="num">Debit</th><th scope="col" class="num">Credit</th></tr></thead>`;
    let bodies = entries.map(journalBody).join('');
    if (withAdjusting && withAdjusting.length) {
      bodies += `<tbody><tr class="group"><th colspan="4" scope="rowgroup">Adjusting entries</th></tr></tbody>`;
      bodies += withAdjusting.map(journalBody).join('');
    }
    return `<div class="table-scroll"><table class="journal">
      <caption class="sr-only">${esc(caption)}</caption>${head}${bodies}</table></div>`;
  }

  function additionalInfo(p) {
    const items = [];
    if (p.ending.notesPay || p.beginning.notesPay) {
      items.push(esc('All notes payable are due in more than one year, so they are long-term liabilities.'));
    }
    items.push(...p.info.map(esc));
    items.push(esc('Ignore income taxes.'));
    if (p.adjustmentsGiven) {
      items.push(esc('The year-end adjusting entries are already included at the end of the journal.'));
    } else {
      items.push(esc('The journal does not include year-end adjusting entries. Record these adjustments before you prepare the statements:') +
        `<ul>${p.adjustments.map((a) => `<li>${esc(a.info)}</li>`).join('')}</ul>`);
    }
    return `<ul class="info-list">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  }

  function renderProblem() {
    const p = problem;
    const tasks = [
      `Review the beginning balances and the journal entries for ${p.year}.`,
      !p.adjustmentsGiven && 'Write the year-end adjusting entries described under additional information.',
      'Post the entries to T-accounts or a worksheet to find each ending balance.',
      'Prepare a multiple-step income statement, a classified balance sheet, and a statement of cash flows using the indirect method.',
    ].filter(Boolean);

    $('#problem').innerHTML = `
      <div class="card">
        <h2>The company</h2>
        <p><strong>${esc(p.company.name)}</strong> ${esc(p.company.what)}. Its fiscal year ends Dec. 31. This problem covers the year ${p.year}.</p>
        <p class="meta">${esc(p.levelLabel)} difficulty · Problem number ${p.seed}</p>
        <h3>Your task</h3>
        <ol>${tasks.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      </div>

      <div class="card">
        <h2>Balances at Dec. 31, ${p.year - 1}</h2>
        <p class="hint">Post-closing trial balance from last year. These are your beginning balances.</p>
        ${trialBalanceTable(p.beginning, `Balances at Dec. 31, ${p.year - 1}`)}
      </div>

      <div class="card">
        <h2>Journal entries for ${p.year}</h2>
        ${journalTable(p.entries, `Journal entries for ${p.year}`, p.adjustmentsGiven ? p.adjustments : null)}
      </div>

      <div class="card">
        <h2>Additional information</h2>
        ${additionalInfo(p)}
      </div>

      <div class="card no-print">
        <h2>Hints and solutions</h2>
        ${p.adjustmentsGiven ? '' : `<details>
          <summary>Adjusting entries</summary>
          ${journalTable(p.adjustments, 'Adjusting entries')}
        </details>`}
        <details>
          <summary>Adjusted trial balance at Dec. 31, ${p.year}</summary>
          <p class="hint">Ending balances after all entries and adjustments, before closing entries.</p>
          ${trialBalanceTable(p.ending, `Adjusted trial balance at Dec. 31, ${p.year}`)}
        </details>
      </div>`;
  }

  // ---------- Worksheets ----------

  const ORDER = ['income', 'balance', 'cashflow'];

  // Consecutive line items form a group; within a group, order doesn't matter.
  function assignGroups(rows) {
    let group = 0;
    let inGroup = false;
    return rows.map((row) => {
      if (row.kind !== 'line') { inGroup = false; return null; }
      if (!inGroup) { group++; inGroup = true; }
      return group;
    });
  }

  // On the advanced level, students decide how many lines each section needs.
  const openLines = () => problem.level === 'advanced';
  let lineCounter = 0;

  function lineRow(st, group, indent, answer) {
    const n = ++lineCounter;
    const remove = openLines()
      ? '<button type="button" class="remove-line no-print" data-action="remove-line" aria-label="Remove this line" title="Remove this line">×</button>'
      : '';
    return `<tr class="row-line indent-${indent}" data-group="${group}">
        <th scope="row"><select id="${st.id}-line-${n}" aria-label="Line item"><option value="">Choose a line item</option>${st.choiceHtml}</select><span class="feedback" aria-live="polite"></span></th>
        <td><div class="amount-cell"><input type="text" inputmode="numeric" autocomplete="off" aria-label="Amount">${remove}</div></td>
        <td class="num answer">${answer}</td>
        <td class="status"></td>
      </tr>`;
  }

  function addRow(st, group, indent) {
    const items = st.rows.filter((r, j) => st.groups[j] === group)
      .map((r) => `<li>${esc(r.label)} <span class="num">${esc(money(r.amount))}</span></li>`).join('');
    return `<tr class="row-add indent-${indent}" data-add="${group}" data-indent="${indent}">
        <td colspan="4">
          <button type="button" class="btn-link no-print" data-action="add-line">+ Add line</button>
          <span class="feedback" aria-live="polite"></span>
          <div class="answer answer-list"><span class="answer-label">Answer for this section</span><ul>${items}</ul></div>
        </td>
      </tr>`;
  }

  function worksheetPanel(st) {
    st.groups = assignGroups(st.rows);
    st.choiceHtml = st.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
    const open = openLines();
    let graded = 0;
    const rows = st.rows.map((row, i) => {
      const indent = row.indent || 0;
      if (row.kind === 'heading') {
        return `<tr class="row-heading indent-${indent}"><th colspan="4" scope="rowgroup">${esc(row.label)}</th></tr>`;
      }
      graded++;
      if (row.kind === 'line') {
        const group = st.groups[i];
        if (!open) {
          return lineRow(st, group, indent, `<span class="answer-label">${esc(row.label)}</span> ${esc(money(row.amount))}`);
        }
        // One starting line per section, then the add button.
        return st.groups[i - 1] === group ? '' : lineRow(st, group, indent, '') + addRow(st, group, indent);
      }
      const id = `${st.id}-${i}`;
      const sign = row.signed ? ' <span class="signed" title="Sign matters">±</span>' : '';
      return `<tr class="row-${row.kind} indent-${indent}" data-row="${i}">
        <th scope="row"><label for="${id}">${esc(row.label)}</label>${sign}<span class="feedback" aria-live="polite"></span></th>
        <td><div class="amount-cell"><input id="${id}" type="text" inputmode="numeric" autocomplete="off"></div></td>
        <td class="num answer">${esc(money(row.amount))}</td>
        <td class="status"></td>
      </tr>`;
    }).join('');

    const hint = open
      ? 'Each section starts with one line. Use “Add line” to add as many as the section needs, and × to remove one.'
      : `${graded} lines to complete.`;

    return `<div class="panel" role="tabpanel" id="panel-${st.id}" aria-labelledby="tab-${st.id}" hidden>
      <div class="statement-head">
        <p>${esc(problem.company.name)}</p>
        <p><strong>${esc(st.title)}</strong></p>
        <p>${esc(st.period)}</p>
      </div>
      <div class="table-scroll"><table class="worksheet">
        <caption class="sr-only">${esc(st.title)} worksheet</caption>
        <thead><tr><th scope="col">Line item</th><th scope="col">Amount</th>
          <th scope="col" class="num answer">Answer</th><th scope="col"><span class="sr-only">Result</span></th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p class="hint">${hint}</p>
      <div class="actions no-print">
        <button type="button" class="btn btn-primary" data-action="check">Check answers</button>
        <button type="button" class="btn" data-action="reveal">Show answers</button>
        <button type="button" class="btn" data-action="clear">Clear</button>
        <p class="score" aria-live="polite"></p>
      </div>
    </div>`;
  }

  function renderWorksheets() {
    $('#tabs').innerHTML = ORDER.map((key, i) => {
      const st = statements[key];
      return `<button type="button" role="tab" id="tab-${st.id}" aria-controls="panel-${st.id}"
        aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(st.title)}<span class="tab-done" aria-hidden="true"> ✓</span></button>`;
    }).join('');
    $('#panels').innerHTML = ORDER.map((key) => worksheetPanel(statements[key])).join('');
    selectTab(statements[ORDER[0]].id);
    updateReportBar();
  }

  function selectTab(id) {
    document.querySelectorAll('#tabs [role="tab"]').forEach((tab) => {
      const on = tab.id === `tab-${id}`;
      tab.setAttribute('aria-selected', on);
      tab.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('#panels .panel').forEach((panel) => {
      panel.hidden = panel.id !== `panel-${id}`;
    });
  }

  function statementFor(panel) {
    const id = panel.id.replace('panel-', '');
    return ORDER.map((k) => statements[k]).find((st) => st.id === id);
  }

  function checkPanel(panel) {
    const st = statementFor(panel);
    const expected = st.rows.filter((r) => r.kind !== 'heading').length;
    let correct = 0;
    const used = new Set();
    const mark = (tr, state, symbol, title) => {
      const status = tr.querySelector('.status');
      tr.classList.add(state);
      status.textContent = symbol;
      status.title = title;
      tr.querySelector('.feedback').textContent = state === 'is-correct' ? '' : title;
    };

    panel.querySelectorAll('tr[data-row], tr[data-group]').forEach((tr) => {
      const select = tr.querySelector('select');
      const value = parseAmount(tr.querySelector('input').value);
      tr.classList.remove('is-correct', 'is-wrong', 'is-blank');
      tr.querySelector('.feedback').textContent = '';

      // Fixed rows grade against themselves; dropdown rows against any unused line in their section.
      let target = st.rows[Number(tr.dataset.row)];
      if (select) {
        if (!select.value && value === null) return mark(tr, 'is-blank', '—', 'Not answered');
        if (!select.value) return mark(tr, 'is-wrong', '✗', 'Choose a line item');
        const group = Number(tr.dataset.group);
        const match = st.rows.findIndex((r, j) => st.groups[j] === group && r.label === select.value && !used.has(j));
        if (match < 0) {
          const elsewhere = st.rows.some((r, j) => r.kind === 'line' && r.label === select.value && st.groups[j] !== group);
          const repeated = st.rows.some((r, j) => used.has(j) && r.label === select.value);
          return mark(tr, 'is-wrong', '✗', repeated ? 'This line item is listed twice'
            : elsewhere ? 'This line item belongs in a different section'
              : 'This line item doesn’t belong on this statement');
        }
        used.add(match);
        target = st.rows[match];
      }

      if (value === null) return mark(tr, select ? 'is-wrong' : 'is-blank', select ? '✗' : '—', select ? 'Enter an amount' : 'Not answered');
      const ok = target.signed ? value === target.amount : Math.abs(value) === Math.abs(target.amount);
      if (ok) correct++;
      mark(tr, ok ? 'is-correct' : 'is-wrong', ok ? '✓' : '✗',
        ok ? 'Correct' : (Math.abs(value) === Math.abs(target.amount) ? 'Check the sign'
          : select ? 'Right line item, wrong amount' : 'Check the amount'));
    });

    // Advanced level: say when a section is still missing a line item.
    panel.querySelectorAll('tr[data-add]').forEach((tr) => {
      const group = Number(tr.dataset.add);
      const needed = st.groups.filter((g) => g === group).length;
      const matched = Array.from(used).filter((j) => st.groups[j] === group).length;
      tr.querySelector('.feedback').textContent = matched < needed ? 'This section is missing at least one line item.' : '';
    });

    panel.querySelector('.score').textContent = `${correct} of ${expected} correct${correct === expected ? '—nice work.' : '.'}`;
    completed[st.id] = correct === expected;
    updateReportBar();
  }

  function clearPanel(panel) {
    const st = statementFor(panel);
    panel.outerHTML = worksheetPanel(st);
    document.getElementById(`panel-${st.id}`).hidden = false;
    markChanged(st.id);
  }

  // ---------- Report ----------

  function markChanged(id) {
    if (!completed[id]) return;
    completed[id] = false;
    updateReportBar();
  }

  function updateReportBar() {
    const done = ORDER.filter((key) => completed[statements[key].id]);
    ORDER.forEach((key) => {
      const id = statements[key].id;
      const tab = document.getElementById(`tab-${id}`);
      tab.classList.toggle('is-done', !!completed[id]);
      tab.setAttribute('aria-label', `${statements[key].title}${completed[id] ? ', completed' : ''}`);
    });
    const ready = done.length === ORDER.length;
    $('#create-report').disabled = !ready;
    $('#report-status').textContent = ready
      ? 'All three statements are correct. You can now create a report.'
      : `Answer all three statements correctly to create a report. Completed: ${done.length} of ${ORDER.length}.`;
    $('#report-bar').classList.toggle('is-ready', ready);
  }

  function showReport() {
    $('#report-body').innerHTML = reportMarkup(problem, statements, today());
    $('#report').hidden = false;
    $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#report h2').focus({ preventScroll: true });
  }

  function hideReport() {
    $('#report').hidden = true;
    $('#report-body').innerHTML = '';
  }

  function today() {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
  }

  function printReport() {
    document.body.classList.add('print-report');
    window.addEventListener('afterprint', () => document.body.classList.remove('print-report'), { once: true });
    window.print();
  }

  function downloadReport() {
    const blob = new Blob([reportDocument(problem, statements, today())], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = reportFileName(problem);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function addLine(btn) {
    const panel = btn.closest('.panel');
    const addTr = btn.closest('tr');
    addTr.insertAdjacentHTML('beforebegin', lineRow(statementFor(panel), Number(addTr.dataset.add), Number(addTr.dataset.indent), ''));
    addTr.previousElementSibling.querySelector('select').focus();
  }

  function removeLine(btn) {
    const tr = btn.closest('tr');
    const siblings = tr.parentNode.querySelectorAll(`tr[data-group="${tr.dataset.group}"]`);
    const addTr = tr.parentNode.querySelector(`tr[data-add="${tr.dataset.group}"]`);
    if (siblings.length > 1) {
      tr.remove();
    } else {
      // Keep one line per section; just empty it.
      tr.querySelector('select').value = '';
      tr.querySelector('input').value = '';
      tr.querySelector('.feedback').textContent = '';
      tr.querySelector('.status').textContent = '';
      tr.classList.remove('is-correct', 'is-wrong', 'is-blank');
    }
    addTr.querySelector('button').focus();
  }

  // ---------- Controls ----------

  function load(seed, level) {
    problem = generateProblem({ seed, level, year: YEAR });
    statements = buildStatements(problem);
    $('#seed').value = seed;
    $('#level').value = level;
    $('#level-description').textContent = LEVELS[level].description + '.';
    writeHash(seed, level);
    completed = {};
    hideReport();
    renderProblem();
    renderWorksheets();
  }

  function init() {
    const style = document.createElement('style');
    style.textContent = REPORT_CSS;
    document.head.appendChild(style);

    $('#level').innerHTML = Object.keys(LEVELS)
      .map((key) => `<option value="${key}">${esc(LEVELS[key].label)}</option>`).join('');

    const fromHash = readHash();
    load(fromHash.seed || randomSeed(), fromHash.level || 'intermediate');

    $('#new-problem').addEventListener('click', () => load(randomSeed(), $('#level').value));
    $('#load-problem').addEventListener('click', () => {
      const seed = parseInt($('#seed').value, 10);
      if (Number.isFinite(seed) && seed > 0) load(seed, $('#level').value);
      else $('#seed').focus();
    });
    $('#seed').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#load-problem').click(); });
    $('#level').addEventListener('change', () => load(problem.seed, $('#level').value));
    $('#print').addEventListener('click', () => window.print());

    $('#tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (tab) selectTab(tab.id.replace('tab-', ''));
    });
    $('#tabs').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = Array.from(document.querySelectorAll('#tabs [role="tab"]'));
      const i = tabs.indexOf(document.activeElement);
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      selectTab(next.id.replace('tab-', ''));
    });

    // Any edit to a completed statement means it needs to be checked again.
    const onEdit = (e) => {
      const panel = e.target.closest('.panel');
      if (panel) markChanged(panel.id.replace('panel-', ''));
    };
    $('#panels').addEventListener('input', onEdit);
    $('#panels').addEventListener('change', onEdit);

    $('#create-report').addEventListener('click', showReport);
    $('#print-report').addEventListener('click', printReport);
    $('#download-report').addEventListener('click', downloadReport);
    $('#close-report').addEventListener('click', () => { hideReport(); $('#create-report').focus(); });

    $('#panels').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const panel = btn.closest('.panel');
      if (btn.dataset.action === 'check') checkPanel(panel);
      if (btn.dataset.action === 'clear') clearPanel(panel);
      if (btn.dataset.action === 'add-line') addLine(btn);
      if (btn.dataset.action === 'remove-line') { markChanged(panel.id.replace('panel-', '')); removeLine(btn); }
      if (btn.dataset.action === 'add-line') markChanged(panel.id.replace('panel-', ''));
      if (btn.dataset.action === 'reveal') {
        const on = panel.classList.toggle('show-answers');
        btn.textContent = on ? 'Hide answers' : 'Show answers';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
