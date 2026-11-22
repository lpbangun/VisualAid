// Trusted mechanics shared by the offline build and classic file:// browser scripts.
const passingLane = (() => {
  const rule = Object.freeze({
    id: 'marker-overlap-v1', width: 240, height: 140, radius: 8,
    statement: 'Draw the straight segment from the passer’s centre to the receiver’s centre. The lane is blocked if the defender’s circular marker touches or crosses that segment; otherwise it is open.',
    hint: 'Trace the segment between the two centres. Look at the edge of the defender’s marker, not just its centre.',
  });
  function evaluate({ passer: [ax, ay], receiver: [bx, by], defender: [cx, cy] }) {
    const dx = bx - ax, dy = by - ay, qx = cx - ax, qy = cy - ay;
    const squaredLength = dx * dx + dy * dy;
    const dot = qx * dx + qy * dy;
    const r2 = rule.radius ** 2;
    // Squared distances with integer inputs; tangency counts, including at endpoints.
    if (dot <= 0) return qx ** 2 + qy ** 2 <= r2 ? 'blocked' : 'open';
    if (dot >= squaredLength) return (cx - bx) ** 2 + (cy - by) ** 2 <= r2 ? 'blocked' : 'open';
    return (qx * dy - qy * dx) ** 2 <= r2 * squaredLength ? 'blocked' : 'open';
  }
  // For display only: the actual decision above uses exact integer inequalities.
  function closest({ passer: [ax, ay], receiver: [bx, by], defender: [cx, cy] }) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.min(1, Math.max(0, ((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy)));
    const x = ax + t * dx, y = ay + t * dy;
    return { x, y, distance: Math.hypot(cx - x, cy - y) };
  }
  const mechanism = result => result === 'blocked'
    ? 'The defender’s circle touches or crosses the straight segment between the passer and receiver.'
    : 'There is a gap between the defender’s circle and the straight segment between the passer and receiver.';
  return { rule, evaluate, closest, mechanism };
})();
if (typeof module === 'object') module.exports = passingLane;
