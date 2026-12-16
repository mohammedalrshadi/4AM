import { MESSAGES } from './messages.js';

export class AppError extends Error {
  constructor(code, extra) {
    super(code);
    this.code = MESSAGES[code] ? code : 'SERVER_ERROR';
    this.extra = extra;
  }
}

export const isKnownCode = (code) => Boolean(MESSAGES[code]);
