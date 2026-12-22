// FR4.5: the last moment a booking can be cancelled online, using that
// facility's own cut-off rather than a fixed two hours.
export const cancelDeadline = (b) => new Date(Date.parse(b.start) - b.cancelCutoffMinutes * 60000).toISOString();
