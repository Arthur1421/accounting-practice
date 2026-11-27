/*
 * Answer keys: builds the income statement, the classified balance sheet,
 * and the statement of cash flows (indirect method) from a generated problem.
 *
 * Each statement is a list of rows:
 *   { kind: 'heading' | 'line' | 'subtotal' | 'total', label, amount, indent, signed }
 * `signed` rows must match the sign of the answer; other rows are graded on
 * the absolute value, since presentation of deductions varies.
 */
(function (root) {
  'use strict';

  const FSP = root.FSP;

  const OPEX = ['wagesExp', 'rentExp', 'utilitiesExp', 'insuranceExp', 'suppliesExp', 'depExp'];
  const CURRENT_ASSETS = ['cash', 'ar', 'inventory', 'supplies', 'prepaidIns'];
  const CURRENT_LIABILITIES = ['ap', 'wagesPay', 'interestPay', 'unearned'];
  const WORKING_CAPITAL = ['ar', 'inventory', 'supplies', 'prepaidIns', 'ap', 'wagesPay', 'interestPay', 'unearned'];

  const heading = (label, indent = 0) => ({ kind: 'heading', label, indent });
  const line = (label, amount, opts = {}) => Object.assign({ kind: 'line', label, amount, indent: 1, signed: false }, opts);
  const subtotal = (label, amount, opts = {}) => Object.assign({ kind: 'subtotal', label, amount, indent: 0, signed: false }, opts);
  const total = (label, amount, opts = {}) => Object.assign({ kind: 'total', label, amount, indent: 0, signed: false }, opts);

  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  // Dropdown choices: every line item in the answer plus plausible wrong ones, alphabetized.
  function optionList(rows, distractors) {
    const labels = rows.filter((r) => r.kind === 'line').map((r) => r.label).concat(distractors);
    return Array.from(new Set(labels)).sort((a, b) => a.localeCompare(b));
  }

  function incomeStatement(p) {
    const E = p.ending;
    const name = (id) => FSP.accountName(p, id);
    const rows = [];

    rows.push(line(name('revenue'), E.revenue, { indent: 0 }));
    let gross = E.revenue;
    if (p.merch) {
      rows.push(line(name('cogs'), E.cogs, { indent: 0 }));
      gross = E.revenue - E.cogs;
      rows.push(subtotal('Gross profit', gross, { signed: true }));
    }

    rows.push(heading('Operating expenses'));
    let opex = 0;
    OPEX.filter((id) => E[id]).forEach((id) => {
      rows.push(line(name(id), E[id]));
      opex += E[id];
    });
    rows.push(subtotal('Total operating expenses', opex));

    const operating = gross - opex;
    rows.push(subtotal('Operating income', operating, { signed: true }));

    const other = [];
    if (E.interestExp) other.push(['interestExp', -E.interestExp]);
    if (E.gainSale) other.push(['gainSale', E.gainSale]);
    if (E.lossSale) other.push(['lossSale', -E.lossSale]);
    let netOther = 0;
    if (other.length) {
      rows.push(heading('Other income and expenses'));
      other.forEach(([id, amount]) => {
        rows.push(line(name(id), amount));
        netOther += amount;
      });
      rows.push(subtotal('Total other income and expenses', netOther, { signed: true }));
    }

    const netIncome = operating + netOther;
    rows.push(total('Net income', netIncome, { signed: true }));

    return {
      id: 'income',
      title: 'Income statement',
      period: `For the year ended Dec. 31, ${p.year}`,
      rows,
      netIncome,
      options: optionList(rows, ['Cost of goods sold', 'Wages expense', 'Rent expense', 'Utilities expense',
        'Insurance expense', 'Supplies expense', 'Depreciation expense', 'Interest expense',
        'Gain on sale of equipment', 'Loss on sale of equipment', 'Dividends', 'Unearned revenue',
        'Accounts receivable', 'Prepaid insurance', 'Interest payable', 'Wages payable']),
    };
  }

  function balanceSheet(p, netIncome) {
    const E = p.ending;
    const name = (id) => FSP.accountName(p, id);
    const rows = [];

    rows.push(heading('Assets'));
    rows.push(heading('Current assets', 1));
    let currentAssets = 0;
    CURRENT_ASSETS.filter((id) => id === 'cash' || E[id]).forEach((id) => {
      rows.push(line(name(id), E[id], { indent: 2 }));
      currentAssets += E[id];
    });
    rows.push(subtotal('Total current assets', currentAssets, { indent: 1 }));

    rows.push(heading('Property and equipment', 1));
    rows.push(line(name('equipment'), E.equipment, { indent: 2 }));
    rows.push(line('Less: accumulated depreciation', -E.accumDep, { indent: 2 }));
    const netEquipment = E.equipment - E.accumDep;
    rows.push(subtotal('Equipment, net', netEquipment, { indent: 1 }));
    const totalAssets = currentAssets + netEquipment;
    rows.push(total('Total assets', totalAssets));

    rows.push(heading('Liabilities and stockholders’ equity'));
    rows.push(heading('Current liabilities', 1));
    let currentLiabilities = 0;
    CURRENT_LIABILITIES.filter((id) => E[id]).forEach((id) => {
      rows.push(line(name(id), E[id], { indent: 2 }));
      currentLiabilities += E[id];
    });
    rows.push(subtotal('Total current liabilities', currentLiabilities, { indent: 1 }));

    let totalLiabilities = currentLiabilities;
    if (E.notesPay) {
      rows.push(heading('Long-term liabilities', 1));
      rows.push(line('Notes payable', E.notesPay, { indent: 2 }));
      totalLiabilities += E.notesPay;
    }
    rows.push(subtotal('Total liabilities', totalLiabilities, { indent: 1 }));

    const endingRE = E.retainedEarnings + netIncome - E.dividends;
    rows.push(heading('Stockholders’ equity', 1));
    rows.push(line(name('commonStock'), E.commonStock, { indent: 2 }));
    rows.push(line(name('retainedEarnings'), endingRE, { indent: 2, signed: true }));
    const totalEquity = E.commonStock + endingRE;
    rows.push(subtotal('Total stockholders’ equity', totalEquity, { indent: 1, signed: true }));

    const totalLE = totalLiabilities + totalEquity;
    rows.push(total('Total liabilities and stockholders’ equity', totalLE));

    return {
      id: 'balance',
      title: 'Balance sheet',
      period: `Dec. 31, ${p.year}`,
      rows,
      options: optionList(rows, ['Cash', 'Accounts receivable', 'Inventory', 'Supplies', 'Prepaid insurance',
        'Equipment', 'Less: accumulated depreciation', 'Accounts payable', 'Wages payable', 'Interest payable',
        'Unearned revenue', 'Notes payable', 'Common stock', 'Retained earnings', 'Dividends',
        'Depreciation expense', 'Supplies expense', 'Insurance expense', name('revenue')]),
      totalAssets,
      totalLE,
      endingRE,
    };
  }

  function cashFlowStatement(p, netIncome) {
    const B = p.beginning;
    const E = p.ending;
    const name = (id) => FSP.accountName(p, id);
    const rows = [];
    const sumItem = (item) => p.entries.filter((e) => e.item === item).reduce((s, e) => s + e.cashEffect, 0);

    rows.push(heading('Cash flows from operating activities'));
    rows.push(line('Net income', netIncome, { signed: true }));
    rows.push(heading('Adjustments to reconcile net income to net cash from operating activities', 1));
    let operating = netIncome;
    const adjust = (label, amount, signed = true) => {
      if (!amount) return;
      rows.push(line(label, amount, { indent: 2, signed }));
      operating += amount;
    };
    adjust(name('depExp'), E.depExp, false);
    adjust(name('lossSale'), E.lossSale, false);
    adjust(name('gainSale'), -E.gainSale);

    WORKING_CAPITAL.forEach((id) => {
      const change = E[id] - B[id];
      if (!change) return;
      const isAsset = FSP.ACCOUNTS[id].type === 'asset';
      const label = isAsset
        ? `Decrease (increase) in ${lowerFirst(name(id))}`
        : `Increase (decrease) in ${lowerFirst(name(id))}`;
      adjust(label, isAsset ? -change : change);
    });
    rows.push(subtotal('Net cash provided by (used in) operating activities', operating, { signed: true }));

    rows.push(heading('Cash flows from investing activities'));
    let investing = 0;
    [['saleEquipment', 'Proceeds from sale of equipment'], ['purchaseEquipment', 'Purchase of equipment']]
      .forEach(([item, label]) => {
        const amount = sumItem(item);
        if (!amount) return;
        rows.push(line(label, amount));
        investing += amount;
      });
    rows.push(subtotal('Net cash provided by (used in) investing activities', investing, { signed: true }));

    rows.push(heading('Cash flows from financing activities'));
    let financing = 0;
    [['borrow', 'Proceeds from notes payable'], ['repay', 'Repayment of notes payable'],
      ['issueStock', 'Issuance of common stock'], ['dividends', 'Payment of dividends']]
      .forEach(([item, label]) => {
        const amount = sumItem(item);
        if (!amount) return;
        rows.push(line(label, amount));
        financing += amount;
      });
    rows.push(subtotal('Net cash provided by (used in) financing activities', financing, { signed: true }));

    const netChange = operating + investing + financing;
    rows.push(subtotal('Net increase (decrease) in cash', netChange, { signed: true }));
    rows.push(line(`Cash, Jan. 1, ${p.year}`, B.cash, { indent: 0 }));
    rows.push(total(`Cash, Dec. 31, ${p.year}`, B.cash + netChange));

    const noncash = p.entries.filter((e) => e.noncash);
    if (noncash.length) {
      rows.push(heading('Noncash investing and financing activities'));
      rows.push(line('Equipment acquired by issuing a note payable', noncash.reduce((s, e) => s + e.noncash, 0)));
    }

    return {
      id: 'cashflow',
      title: 'Statement of cash flows',
      period: `For the year ended Dec. 31, ${p.year}`,
      rows,
      options: optionList(rows, ['Net income', 'Depreciation expense', 'Gain on sale of equipment',
        'Loss on sale of equipment', 'Proceeds from sale of equipment', 'Purchase of equipment',
        'Proceeds from notes payable', 'Repayment of notes payable', 'Issuance of common stock',
        'Payment of dividends', 'Purchase of inventory', 'Decrease (increase) in equipment',
        'Increase (decrease) in retained earnings', 'Increase (decrease) in dividends',
        'Equipment acquired by issuing a note payable', `Cash, Jan. 1, ${p.year}`]
        .concat(WORKING_CAPITAL.map((id) => (FSP.ACCOUNTS[id].type === 'asset'
          ? `Decrease (increase) in ${lowerFirst(name(id))}`
          : `Increase (decrease) in ${lowerFirst(name(id))}`)))),
      operating, investing, financing, netChange,
      endingCash: B.cash + netChange,
    };
  }

  function buildStatements(p) {
    const income = incomeStatement(p);
    const balance = balanceSheet(p, income.netIncome);
    const cashflow = cashFlowStatement(p, income.netIncome);
    return { income, balance, cashflow };
  }

  root.FSP = Object.assign(root.FSP || {}, { buildStatements });
})(typeof window !== 'undefined' ? window : globalThis);
