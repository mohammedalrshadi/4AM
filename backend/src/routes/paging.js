import { AppError } from '../errors.js';

// Lists that come newest first, one page at a time: the client passes
// `nextBefore` back as ?before= to get the next page.
export function readBefore(req) {
  if (req.query.before === undefined) return null;
  const before = Number(req.query.before);
  if (!Number.isSafeInteger(before) || before < 1) throw new AppError('INVALID_INPUT', { fields: { before: 'invalid' } });
  return before;
}

// `rows` holds one more than a page when there is a next one.
export function toPage(rows, size) {
  const items = rows.slice(0, size);
  return { items, nextBefore: rows.length > size ? items.at(-1).id : null };
}
