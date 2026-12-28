// Counts steps from the phone's motion sensor. Used only when there is no GPS. Nothing leaves the phone.
let on = false, tell = null, g = 9.81, low = 0, armed = true, last = 0, row = 0;
export let seen = false;
export function listen(fn) { tell = fn; if (!on) { on = true; addEventListener('devicemotion', feel); } }
function feel(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; seen = true;
  const t = e.timeStamp, m = Math.hypot(a.x, a.y, a.z); g += (m - g) * .02; low += (m - g - low) * .3;
  if (low < -.15) armed = true;
  if (low < .55 || !armed) return; armed = false; const dt = t - last; if (dt < 280) return; last = t;
  row = dt < 1500 ? row + 1 : 1; // four in a rhythm is walking, less is only moving the phone
  if (row === 4) tell(4); else if (row > 4) tell(1);
}
