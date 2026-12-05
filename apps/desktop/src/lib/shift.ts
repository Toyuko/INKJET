/** Shift-hours gate for Site Gateway cycles (pure — unit tested). */
export function inShift(s: { shiftHoursOnly: boolean; shiftStart?: string; shiftEnd?: string }, now = new Date()): boolean {
  if (!s.shiftHoursOnly || !s.shiftStart || !s.shiftEnd) return true;
  const mins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = s.shiftStart.split(":").map(Number);
  const [eh, em] = s.shiftEnd.split(":").map(Number);
  const a = (sh ?? 0) * 60 + (sm ?? 0);
  const b = (eh ?? 0) * 60 + (em ?? 0);
  return a <= b ? mins >= a && mins < b : mins >= a || mins < b;
}

/** Clamp Site Gateway interval to the product window: 30 seconds – 15 minutes. */
export function clampGatewayInterval(seconds: number): number {
  if (!Number.isFinite(seconds)) return 60;
  return Math.min(900, Math.max(30, Math.round(seconds)));
}
