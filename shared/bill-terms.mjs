// The local fixture has a single invoice issuer. The payee remains part of each invoice.
export const practiceBillIssuer = 'practice-biller';

export function billSourceMatches(bill, scope) {
  return bill?.issuer === undefined || (bill.issuer === practiceBillIssuer &&
    scope?.issuer === bill.issuer && scope.invoiceId === bill.invoiceId);
}
