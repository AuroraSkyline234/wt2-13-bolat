import { calculateStayPrice } from '../lib/calculator.js';
import { validateStayInput } from '../lib/validate.js';
import { appendHistory, getHistory } from '../lib/storage.js';

export function quote(input) {
  const { ok, values, errors } = validateStayInput(input);
  if (!ok) return { errors };
  return { values, result: calculateStayPrice(values) };
}
export async function record(values, result) {
  await appendHistory(values, result);
}
export function history() {
  return getHistory(10);
}
