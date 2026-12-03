import { SharedArray } from 'k6/data';
const customerData = new SharedArray('customers', function () {
 const raw = open('../data/medusa_synthetic_customers_1k.csv').split('\n');
 raw.shift(); // Remove header row
 return raw.filter(row => row.trim().length > 0).map(row => {
 const cols = row.split(',');
 return {
 email: cols,
 firstName: cols[9],
 lastName: cols[10],
 address: cols[21],
 postalCode: cols[1],
 quantity: parseInt(cols[22]) || 1,
 discountCod};
 });
});