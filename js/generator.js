/*
 * Problem generator: builds a fictional company, its beginning balances,
 * a year of journal entries, and year-end adjustments. Every amount comes
 * from a seeded random number generator, so a seed always rebuilds the
 * same problem.
 */
(function (root) {
  'use strict';

  // ---------- Chart of accounts ----------

  const ACCOUNTS = {
    cash:             { name: 'Cash', type: 'asset', normal: 'dr' },
    ar:               { name: 'Accounts receivable', type: 'asset', normal: 'dr' },
    inventory:        { name: 'Inventory', type: 'asset', normal: 'dr' },
    supplies:         { name: 'Supplies', type: 'asset', normal: 'dr' },
    prepaidIns:       { name: 'Prepaid insurance', type: 'asset', normal: 'dr' },
    equipment:        { name: 'Equipment', type: 'asset', normal: 'dr' },
    accumDep:         { name: 'Accumulated depreciation—equipment', type: 'contra', normal: 'cr' },
    ap:               { name: 'Accounts payable', type: 'liability', normal: 'cr' },
    wagesPay:         { name: 'Wages payable', type: 'liability', normal: 'cr' },
    interestPay:      { name: 'Interest payable', type: 'liability', normal: 'cr' },
    unearned:         { name: 'Unearned revenue', type: 'liability', normal: 'cr' },
    notesPay:         { name: 'Notes payable (long-term)', type: 'liability', normal: 'cr' },
    commonStock:      { name: 'Common stock', type: 'equity', normal: 'cr' },
    retainedEarnings: { name: 'Retained earnings', type: 'equity', normal: 'cr' },
    dividends:        { name: 'Dividends', type: 'equity', normal: 'dr' },
    revenue:          { name: 'Sales revenue', type: 'revenue', normal: 'cr' },
    cogs:             { name: 'Cost of goods sold', type: 'expense', normal: 'dr' },
    wagesExp:         { name: 'Wages expense', type: 'expense', normal: 'dr' },
    rentExp:          { name: 'Rent expense', type: 'expense', normal: 'dr' },
    utilitiesExp:     { name: 'Utilities expense', type: 'expense', normal: 'dr' },
    insuranceExp:     { name: 'Insurance expense', type: 'expense', normal: 'dr' },
    suppliesExp:      { name: 'Supplies expense', type: 'expense', normal: 'dr' },
    depExp:           { name: 'Depreciation expense', type: 'expense', normal: 'dr' },
    interestExp:      { name: 'Interest expense', type: 'expense', normal: 'dr' },
    gainSale:         { name: 'Gain on sale of equipment', type: 'gain', normal: 'cr' },
    lossSale:         { name: 'Loss on sale of equipment', type: 'loss', normal: 'dr' },
  };

  function accountName(problem, id) {
    if (id === 'revenue') return problem.merch ? 'Sales revenue' : 'Service revenue';
    return ACCOUNTS[id].name;
  }

  // ---------- Seeded random numbers ----------

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundTo(n, step) { return Math.round(n / step) * step; }
  function floorTo(n, step) { return Math.floor(n / step) * step; }

  function makeRandom(seed) {
    const next = mulberry32(seed);
    const r = {
      float: next,
      between: (lo, hi) => lo + next() * (hi - lo),
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      amt: (lo, hi, step = 100) => roundTo(lo + next() * (hi - lo), step),
      shuffle(arr) {
        const out = arr.slice();
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      },
    };
    return r;
  }

  // ---------- Formatting (UC Santa Cruz editorial style) ----------

  // Abbreviate only Jan., Feb., Aug., Sept., Oct., Nov., and Dec.
  const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

  function formatDate(d, withYear = true) {
    return `${MONTHS[d.month]} ${d.day}${withYear ? `, ${d.year}` : ''}`;
  }

  function dayOfYearToDate(year, doy) {
    const dt = new Date(Date.UTC(year, 0, doy));
    return { year, month: dt.getUTCMonth(), day: dt.getUTCDate() };
  }

  function money(n) {
    const s = '$' + Math.abs(n).toLocaleString('en-US');
    return n < 0 ? `(${s})` : s;
  }

  // ---------- Company ----------

  const NAME_PREFIXES = ['Seabright', 'Harbor Light', 'Redwood Ridge', 'Granite Bay', 'Cypress Lane',
    'Meadowlark', 'Summit Trail', 'Bayview', 'Coastline', 'Pinecrest', 'Driftwood', 'Sandpiper'];

  const MERCH_TYPES = [
    { suffix: 'Outfitters', what: 'sells camping and hiking gear' },
    { suffix: 'Bike Shop', what: 'sells bicycles and cycling accessories' },
    { suffix: 'Books', what: 'sells new and used books' },
    { suffix: 'Surf Supply', what: 'sells surfboards and wetsuits' },
    { suffix: 'Kitchenware', what: 'sells cookware and kitchen tools' },
  ];

  const SERVICE_TYPES = [
    { suffix: 'Consulting', what: 'provides small-business consulting' },
    { suffix: 'Design Studio', what: 'provides graphic and web design services' },
    { suffix: 'Tutoring', what: 'provides tutoring for high school and college students' },
    { suffix: 'Landscaping', what: 'provides landscaping and garden maintenance' },
    { suffix: 'Bookkeeping', what: 'provides bookkeeping services for local businesses' },
  ];

  function makeCompany(r, merch) {
    const type = r.pick(merch ? MERCH_TYPES : SERVICE_TYPES);
    return { name: `${r.pick(NAME_PREFIXES)} ${type.suffix}`, what: type.what };
  }

  // ---------- Beginning balances ----------

  // Returns normal-balance (always positive) amounts for the prior year-end.
  function makeBeginning(r, merch, level) {
    const b = {};
    b.cash = r.amt(8000, 20000);
    b.ar = r.amt(3000, 9000);
    b.inventory = merch ? r.amt(10000, 20000) : 0;
    b.supplies = r.amt(400, 1500, 50);
    b.prepaidIns = r.pick([0, 600, 900, 1200]);
    b.equipment = r.amt(20000, 60000, 1000);
    b.accumDep = roundTo(b.equipment * r.between(0.2, 0.4), 100);
    b.ap = r.amt(2000, 7000);
    b.wagesPay = r.amt(500, 2000);
    b.interestPay = level === 'basic' ? 0 : r.amt(100, 600, 50);
    b.unearned = r.float() < 0.5 ? 0 : r.amt(800, 3000);
    b.notesPay = level === 'basic' ? 0 : r.amt(10000, 30000, 1000);

    const assets = () => b.cash + b.ar + b.inventory + b.supplies + b.prepaidIns + b.equipment - b.accumDep;
    const liabilities = b.ap + b.wagesPay + b.interestPay + b.unearned + b.notesPay;
    // Keep owners' equity comfortably positive.
    if (assets() - liabilities < 12000) b.cash += Math.ceil((12000 - (assets() - liabilities)) / 1000) * 1000;

    const equity = assets() - liabilities;
    b.commonStock = roundTo(equity * r.between(0.4, 0.6), 1000);
    b.retainedEarnings = equity - b.commonStock;
    return b;
  }

  // ---------- Ledger helpers ----------

  const CASH_FLOOR = 1500;

  const dr = (acct, amount) => ({ acct, dr: amount, cr: 0 });
  const cr = (acct, amount) => ({ acct, dr: 0, cr: amount });

  function toSigned(id, v) { return ACCOUNTS[id].normal === 'dr' ? v : -v; }
  function normalBalance(bal, id) { return ACCOUNTS[id].normal === 'dr' ? bal[id] : -bal[id]; }

  function post(bal, entry) {
    entry.lines.forEach((l) => { bal[l.acct] += l.dr - l.cr; });
  }

  // ---------- Transactions ----------
  // Each returns { desc, lines, cf?, item?, info? } or null when the
  // company's balances can't support it (for example, not enough cash).

  function sale(c, onCredit) {
    let amount = c.r.amt(8000, 20000);
    let cost = 0;
    if (c.merch) {
      const ratio = c.r.between(0.45, 0.55);
      const inv = c.nb('inventory');
      if (amount * ratio > inv) amount = floorTo(inv / ratio, 100);
      cost = Math.min(roundTo(amount * ratio, 50), floorTo(inv, 50));
      if (amount < 2000 || cost <= 0) return null;
    }
    const lines = [dr(onCredit ? 'ar' : 'cash', amount), cr('revenue', amount)];
    if (c.merch) lines.push(dr('cogs', cost), cr('inventory', cost));
    const what = c.merch ? 'Sold merchandise' : 'Performed services';
    return { desc: `${what} ${onCredit ? 'on account' : 'for cash'}`, lines };
  }

  function cashExpense(c, acct, amount, desc) {
    if (amount > c.avail()) return null;
    return { desc, lines: [dr(acct, amount), cr('cash', amount)] };
  }

  // Pays an expense, plus (the first time) the liability carried over from last year.
  function payWithAccrual(c, flag, liability, expense, amount, desc, priorDesc) {
    const owed = c.flags[flag] ? 0 : c.nb(liability);
    if (owed + amount > c.avail()) return null;
    c.flags[flag] = true;
    const lines = [];
    if (owed) lines.push(dr(liability, owed));
    lines.push(dr(expense, amount), cr('cash', owed + amount));
    return { desc: owed ? `${desc}, including ${money(owed)} ${priorDesc}` : desc, lines };
  }

  const TX = {
    cashSale: (c) => sale(c, false),
    creditSale: (c) => sale(c, true),

    collectAR(c) {
      const amount = roundTo(c.nb('ar') * c.r.between(0.5, 0.9), 100);
      if (amount < 500) return null;
      return { desc: 'Collected cash from customers on account', lines: [dr('cash', amount), cr('ar', amount)] };
    },

    purchaseInventory(c) {
      if (!c.merch) return null;
      const amount = c.r.amt(10000, 20000);
      return { desc: 'Purchased merchandise inventory on account', lines: [dr('inventory', amount), cr('ap', amount)] };
    },

    payAP(c) {
      const amount = Math.min(roundTo(c.nb('ap') * c.r.between(0.5, 0.9), 100), floorTo(c.avail(), 100));
      if (amount < 500) return null;
      return { desc: 'Paid suppliers on account', lines: [dr('ap', amount), cr('cash', amount)] };
    },

    payWages(c) {
      return payWithAccrual(c, 'paidWagesPay', 'wagesPay', 'wagesExp', c.r.amt(3000, 8000),
        'Paid employee wages', 'earned by employees last year');
    },

    payInterest(c) {
      if (c.nb('notesPay') <= 0) return null;
      return payWithAccrual(c, 'paidInterestPay', 'interestPay', 'interestExp', c.r.amt(300, 1200, 50),
        'Paid interest on notes payable', 'accrued at the end of last year');
    },

    payRent: (c) => cashExpense(c, 'rentExp', c.r.amt(2400, 6000), 'Paid rent for the store and office'),
    payUtilities: (c) => cashExpense(c, 'utilitiesExp', c.r.amt(300, 1500, 50), 'Paid the utility bill'),

    buySupplies(c) {
      const amount = c.r.amt(400, 2000, 50);
      const onAccount = c.r.float() < 0.5;
      if (!onAccount && amount > c.avail()) return null;
      return {
        desc: `Purchased supplies ${onAccount ? 'on account' : 'for cash'}`,
        lines: [dr('supplies', amount), cr(onAccount ? 'ap' : 'cash', amount)],
      };
    },

    prepayInsurance(c) {
      const amount = c.r.amt(1800, 4800);
      if (amount > c.avail()) return null;
      return { desc: 'Paid in advance for a one-year insurance policy', lines: [dr('prepaidIns', amount), cr('cash', amount)] };
    },

    receiveAdvance(c) {
      const amount = c.r.amt(1500, 6000);
      return {
        desc: `Received cash from customers in advance for future ${c.merch ? 'orders' : 'services'}`,
        lines: [dr('cash', amount), cr('unearned', amount)],
      };
    },

    buyEquipCash(c) {
      const amount = c.r.amt(4000, 15000, 500);
      if (amount > c.avail()) return null;
      return {
        desc: 'Purchased equipment for cash',
        lines: [dr('equipment', amount), cr('cash', amount)],
        cf: 'investing', item: 'purchaseEquipment',
      };
    },

    buyEquipNote(c) {
      const amount = c.r.amt(8000, 25000, 500);
      return {
        desc: 'Acquired equipment by signing a long-term note payable',
        lines: [dr('equipment', amount), cr('notesPay', amount)],
        noncash: amount,
        info: (date) => `On ${date}, the company acquired equipment costing ${money(amount)} by signing a long-term note payable. No cash changed hands.`,
      };
    },

    sellEquip(c) {
      const cost = roundTo(c.nb('equipment') * c.r.between(0.1, 0.25), 500);
      const acc = Math.min(roundTo(cost * c.r.between(0.3, 0.7), 100), floorTo(c.nb('accumDep'), 100));
      const bookValue = cost - acc;
      if (cost <= 0 || bookValue <= 0) return null;
      let diff = roundTo(bookValue * c.r.between(-0.3, 0.3), 100);
      if (diff === 0) diff = c.r.float() < 0.5 ? -100 : 100;
      const proceeds = bookValue + diff;
      const lines = [dr('cash', proceeds)];
      if (acc) lines.push(dr('accumDep', acc));
      if (diff < 0) lines.push(dr('lossSale', -diff));
      lines.push(cr('equipment', cost));
      if (diff > 0) lines.push(cr('gainSale', diff));
      return {
        desc: `Sold equipment for cash at a ${diff > 0 ? 'gain' : 'loss'}`,
        lines, cf: 'investing', item: 'saleEquipment',
        info: (date) => `On ${date}, the company sold equipment with an original cost of ${money(cost)} and accumulated depreciation of ${money(acc)} for ${money(proceeds)} in cash.`,
      };
    },

    borrowNote(c) {
      const amount = c.r.amt(5000, 20000, 1000);
      return {
        desc: 'Borrowed cash by signing a long-term note payable',
        lines: [dr('cash', amount), cr('notesPay', amount)],
        cf: 'financing', item: 'borrow',
      };
    },

    repayNote(c) {
      const amount = Math.min(roundTo(c.nb('notesPay') * c.r.between(0.1, 0.3), 500), floorTo(c.avail(), 500));
      if (amount < 1000) return null;
      return {
        desc: 'Paid principal on notes payable',
        lines: [dr('notesPay', amount), cr('cash', amount)],
        cf: 'financing', item: 'repay',
      };
    },

    issueStock(c) {
      const amount = c.r.amt(5000, 20000, 1000);
      return {
        desc: 'Issued common stock for cash',
        lines: [dr('cash', amount), cr('commonStock', amount)],
        cf: 'financing', item: 'issueStock',
      };
    },

    payDividends(c) {
      const amount = Math.min(c.r.amt(1000, 4000), floorTo(c.avail(), 100));
      if (amount < 500) return null;
      return {
        desc: 'Declared and paid cash dividends to stockholders',
        lines: [dr('dividends', amount), cr('cash', amount)],
        cf: 'financing', item: 'dividends',
      };
    },
  };

  // ---------- Year-end adjustments ----------

  function makeAdjustments(c) {
    const list = [];
    const add = (desc, lines, info) => {
      const adj = { desc, lines, info };
      list.push(adj);
      post(c.bal, { lines });
    };

    const dep = roundTo(c.nb('equipment') * c.r.between(0.08, 0.15), 100);
    add('Recorded depreciation on equipment for the year',
      [dr('depExp', dep), cr('accumDep', dep)],
      `Depreciation on equipment for the year is ${money(dep)}.`);

    if (c.nb('prepaidIns') > 0) {
      const expired = roundTo(c.nb('prepaidIns') * c.r.between(0.5, 0.8), 50);
      add('Recorded insurance coverage that expired during the year',
        [dr('insuranceExp', expired), cr('prepaidIns', expired)],
        `Insurance coverage that expired during the year totals ${money(expired)}.`);
    }

    const supplies = c.nb('supplies');
    if (supplies > 0) {
      const used = roundTo(supplies * c.r.between(0.55, 0.85), 50);
      add('Recorded supplies used during the year',
        [dr('suppliesExp', used), cr('supplies', used)],
        `A count on Dec. 31 shows ${money(supplies - used)} of supplies still on hand.`);
    }

    const wages = c.r.amt(600, 2500);
    add('Accrued wages earned by employees but not yet paid',
      [dr('wagesExp', wages), cr('wagesPay', wages)],
      `Employees earned ${money(wages)} of wages in late December that will be paid in January.`);

    if (c.nb('unearned') > 0) {
      const earned = roundTo(c.nb('unearned') * c.r.between(0.4, 0.8), 100);
      if (earned > 0) {
        add('Recognized revenue that customers had paid for in advance',
          [dr('unearned', earned), cr('revenue', earned)],
          `During the year, the company ${c.merch ? 'delivered orders' : 'performed services'} worth ${money(earned)} that customers had paid for in advance.`);
      }
    }

    if (c.nb('notesPay') > 0) {
      const interest = c.r.amt(150, 900, 50);
      add('Accrued interest on notes payable',
        [dr('interestExp', interest), cr('interestPay', interest)],
        `Interest of ${money(interest)} has accrued on notes payable and will be paid next year.`);
    }
    return list;
  }

  // ---------- Difficulty levels ----------

  const BASE = ['cashSale', 'cashSale', 'creditSale', 'creditSale', 'collectAR', 'collectAR', 'payWages',
    'payWages', 'payRent', 'payUtilities', 'buySupplies', 'prepayInsurance', 'receiveAdvance',
    'buyEquipCash', 'payDividends', 'payAP'];

  const LEVELS = {
    basic: {
      label: 'Basic',
      description: 'Service company, all adjusting entries given',
      merch: false,
      required: BASE.concat(['issueStock']),
      extra: 2,
      pool: ['cashSale', 'creditSale', 'collectAR', 'payUtilities', 'buySupplies'],
    },
    intermediate: {
      label: 'Intermediate',
      description: 'Merchandising company with notes payable, all adjusting entries given',
      merch: true,
      required: BASE.concat(['cashSale', 'purchaseInventory', 'purchaseInventory', 'purchaseInventory', 'payAP', 'borrowNote',
        'payInterest', 'issueStock']),
      extra: 2,
      pool: ['cashSale', 'creditSale', 'collectAR', 'purchaseInventory', 'payAP', 'buySupplies'],
    },
    advanced: {
      label: 'Advanced',
      description: 'Adds an equipment sale and a noncash transaction; you record the adjustments',
      merch: true,
      required: BASE.concat(['cashSale', 'purchaseInventory', 'purchaseInventory', 'purchaseInventory', 'payAP', 'borrowNote',
        'payInterest', 'issueStock', 'sellEquip', 'buyEquipNote', 'repayNote']),
      extra: 2,
      pool: ['cashSale', 'creditSale', 'collectAR', 'purchaseInventory', 'payAP', 'buySupplies'],
    },
  };

  function uniqueSortedDays(r, n) {
    const days = new Set();
    while (days.size < n) days.add(r.int(3, 358));
    return Array.from(days).sort((a, b) => a - b);
  }

  function finalize(tx, date, adjusting) {
    const debits = tx.lines.reduce((s, l) => s + l.dr, 0);
    const credits = tx.lines.reduce((s, l) => s + l.cr, 0);
    if (debits !== credits) throw new Error(`Unbalanced entry: ${tx.desc}`);
    const cashLine = tx.lines.find((l) => l.acct === 'cash');
    return {
      date, desc: tx.desc, lines: tx.lines, adjusting,
      cf: cashLine ? (tx.cf || 'operating') : null,
      item: tx.item || null,
      cashEffect: cashLine ? cashLine.dr - cashLine.cr : 0,
      noncash: tx.noncash || 0,
    };
  }

  // ---------- Main entry point ----------

  function generateProblem({ seed, level = 'intermediate', year }) {
    const cfg = LEVELS[level] || LEVELS.intermediate;
    const r = makeRandom(seed);
    const merch = cfg.merch;
    const company = makeCompany(r, merch);
    const beginning = makeBeginning(r, merch, level);

    const bal = {};
    Object.keys(ACCOUNTS).forEach((id) => { bal[id] = toSigned(id, beginning[id] || 0); });

    const c = {
      r, merch, bal, flags: {},
      nb: (id) => normalBalance(bal, id),
      avail: () => normalBalance(bal, 'cash') - CASH_FLOOR,
    };

    const plan = r.shuffle(cfg.required.concat(Array.from({ length: cfg.extra }, () => r.pick(cfg.pool))));
    const days = uniqueSortedDays(r, plan.length);
    const fallbacks = ['cashSale', 'collectAR', merch ? 'purchaseInventory' : 'creditSale'];

    const entries = [];
    const info = [];
    plan.forEach((type, i) => {
      let tx = TX[type](c);
      for (let f = 0; !tx && f < fallbacks.length; f++) tx = TX[fallbacks[f]](c);
      if (!tx) return;
      const date = dayOfYearToDate(year, days[i]);
      const entry = finalize(tx, date, false);
      post(bal, entry);
      entries.push(entry);
      if (tx.info) info.push(tx.info(formatDate(date)));
    });

    const yearEnd = { year, month: 11, day: 31 };
    const adjustments = makeAdjustments(c).map((adj) => {
      const entry = finalize(adj, yearEnd, true);
      entry.info = adj.info;
      return entry;
    });

    const beginNormal = {};
    const ending = {};
    Object.keys(ACCOUNTS).forEach((id) => {
      beginNormal[id] = beginning[id] || 0;
      ending[id] = normalBalance(bal, id);
    });

    return {
      seed, level, levelLabel: cfg.label, year, company, merch,
      beginning: beginNormal,
      ending, // adjusted balances, before closing entries
      entries,
      adjustments,
      adjustmentsGiven: level !== 'advanced',
      info,
    };
  }

  root.FSP = Object.assign(root.FSP || {}, {
    ACCOUNTS, LEVELS, accountName, generateProblem, formatDate, money,
  });
})(typeof window !== 'undefined' ? window : globalThis);
