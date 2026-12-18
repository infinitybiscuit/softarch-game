// What each keystone teaches. Shown on the lesson card when it is earned.
// "twin" is the infrastructure idea the player already knows.
export const LESSONS = {
  law1: {
    name: 'The First Law',
    chapter: 'Chapter 1 · Introduction',
    body: 'Everything in software architecture is a trade-off. If you think you have found a choice with no downside, you have not found the downside yet. An architect\'s job is to name what each option gives up, then pick the least-worst fit.',
    twin: 'RAID 0 versus RAID 1. One is fast, the other survives a failed disk. You never get both for free.',
  },
  law2: {
    name: 'The Second Law',
    chapter: 'Chapter 1 · Introduction',
    body: 'Why is more important than how. Anyone can read how a system is built from the system itself. Why it was built that way is lost unless someone writes it down, and without it the next person removes the wall that was keeping the racks cool.',
    twin: 'A firewall rule with no comment. Nobody dares delete it, and nobody knows what breaks if they do.',
    code: '// Retry three times because the payment provider\n// drops about 1 in 200 calls during their nightly batch.\n// Agreed with their support team, see decision record 14.\nconst PAYMENT_RETRIES = 3;',
    codeNote: 'A comment that explains why is worth more than one that repeats what the code already says.',
  },
  cohesion: {
    name: 'Cohesion',
    chapter: 'Chapter 3 · Modularity',
    body: 'A module is cohesive when the things inside it belong together and change for the same reasons. Everything about taking money lives in Payments, everything about stock lives in Stock. A "Utils" box where everything gets thrown is the opposite.',
    twin: 'Labelling and grouping the patch panel by service, instead of plugging each cable into whichever port was free.',
    code: '// payments.js: everything about money, and nothing else\nexport function takePayment(order) { /* ... */ }\nexport function refundCard(order)  { /* ... */ }\n\n// stock.js: everything about what is on the shelves\nexport function reserveItem(sku)   { /* ... */ }\nexport function countStock(sku)    { /* ... */ }',
    codeNote: 'Each file is a module. When the refund rules change, only payments.js changes.',
  },
  coupling: {
    name: 'Coupling',
    chapter: 'Chapter 3 · Modularity',
    body: 'Coupling is how much one module depends on others. Incoming links are called afferent coupling and outgoing links efferent coupling. Some links are real needs: Orders genuinely needs Payments. Others are accidents, like borrowing a date formatter from Utils. Remove the accidents, and put a stable interface on the real needs so a change on one side stops shaking the other.',
    twin: 'Ten VMs all mounting one NAS share. Nobody can change the share without breaking someone, so you give each its own export behind a stable protocol.',
    code: '// Orders depends on an interface, not on one provider.\nclass Orders {\n  constructor(payments) { this.payments = payments; }\n  checkout(order) {\n    return this.payments.charge(order.total);\n  }\n}\n\n// Anything with a charge(amount) method can plug in:\nnew Orders(new CardPayments());\nnew Orders(new InvoicePayments());',
    codeNote: 'The constructor takes "something that can charge". That is the socket you placed on the cable.',
  },
  connascence: {
    name: 'Connascence',
    chapter: 'Chapter 3 · Modularity',
    body: 'Two parts are connascent when changing one forces you to change the other. The weakest kind is connascence of name: both sides agree on a name, and anything behind it can change. Stronger kinds, like two places sharing a magic value, break silently when someone edits only one of them.',
    twin: 'Two servers that both hard-code the same IP address. Give it a DNS name, and the address can change without touching either server.',
    code: '// Before: two lifts share one magic number\nliftA.stopAt(7);\nliftB.stopAt(7);\n\n// After: each meaning has its own name\nconst LIFT_A_STOP = 5.5;  // the ledge\nconst LIFT_B_STOP = 7;    // the roof hatch\nliftA.stopAt(LIFT_A_STOP);\nliftB.stopAt(LIFT_B_STOP);',
    codeNote: 'Same numbers, but now each one says what it means, and changing one cannot break the other.',
  },
};
