// Fuzz test: generates many problems and checks that the answer keys are
// internally consistent. Run with: node tests/verify.js
'use strict';

require('../js/generator.js');
require('../js/statements.js');

const { generateProblem, buildStatements, ACCOUNTS } = globalThis.FSP;

const failures = [];
const stats = { losses: 0, entries: 0 };
const RUNS = 3000;

for (let seed = 1; seed <= RUNS; seed++) {
  for (const level of ['basic', 'intermediate', 'advanced']) {
    const p = generateProblem({ seed, level, year: 2025 });
    const s = buildStatements(p);
    const tag = `${level} seed ${seed}`;
    const fail = (msg) => failures.push(`${tag}: ${msg}`);

    // Every ending balance should be zero or on its normal side.
    Object.keys(ACCOUNTS).forEach((id) => {
      if (p.ending[id] < 0) fail(`${id} has an abnormal balance of ${p.ending[id]}`);
    });

    // Cash never dips below zero during the year.
    let cash = p.beginning.cash;
    p.entries.concat(p.adjustments).forEach((e) => {
      cash += e.cashEffect;
      if (cash < 0) fail(`cash went negative (${cash})`);
    });

    if (s.balance.totalAssets !== s.balance.totalLE) {
      fail(`balance sheet off: ${s.balance.totalAssets} vs ${s.balance.totalLE}`);
    }
    if (s.cashflow.endingCash !== p.ending.cash) {
      fail(`cash flow ending cash ${s.cashflow.endingCash} vs ledger ${p.ending.cash}`);
    }

    // Indirect-method operating cash must match the cash actually moved by operating entries.
    const byCategory = { operating: 0, investing: 0, financing: 0 };
    p.entries.concat(p.adjustments).forEach((e) => { if (e.cf) byCategory[e.cf] += e.cashEffect; });
    ['operating', 'investing', 'financing'].forEach((k) => {
      if (byCategory[k] !== s.cashflow[k]) fail(`${k} ${s.cashflow[k]} vs direct ${byCategory[k]}`);
    });

    if (s.income.netIncome < 0) stats.losses++;
    stats.entries += p.entries.length;
  }
}

const total = RUNS * 3;
console.log(`Problems generated: ${total}`);
console.log(`Average entries per problem: ${(stats.entries / total).toFixed(1)}`);
console.log(`Problems with a net loss: ${stats.losses} (${((stats.losses / total) * 100).toFixed(1)}%)`);
if (failures.length) {
  console.log(`\n${failures.length} failures:`);
  failures.slice(0, 20).forEach((f) => console.log('  ' + f));
  process.exit(1);
}
console.log('All checks passed.');
