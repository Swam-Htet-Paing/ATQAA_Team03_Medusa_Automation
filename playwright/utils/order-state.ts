import * as fs from 'fs';
import * as path from 'path';

export interface OrderState {
  orderId: string;
  email: string;
}

// One file per browser, so the Chromium and Firefox runs never overwrite each other.
const stateFile = (browser: string): string =>
  path.join(__dirname, '../.auth', `order-state-${browser}.json`);

export function saveOrderState(browser: string, state: OrderState): void {
  const file = stateFile(browser);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(state, null, 2));
}

export function loadOrderState(browser: string): OrderState | undefined {
  const file = stateFile(browser);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf-8')) as OrderState) : undefined;
}
