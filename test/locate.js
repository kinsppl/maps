// Turns the phone's location readings into one steady place. Each reading comes with "accurate to N metres".
// Good readings pull the dot strongly, poor ones only a little, and a wild poor one is ignored.
// v is how unsure the current place is, in square metres. It grows with time, faster when moving fast.
export function steady(old, now, metres) {
  const raw = { ...now, v: now.acc * now.acc, rough: now.acc > 300 };
  if (!old || old.est || !old.v || old.rough || now.t - old.t > 60000) return raw;
  const d = metres(old.at, now.at), dt = Math.max(0, (now.t - old.t) / 1000), fast = Math.max(2, now.speed || 0);
  if (now.acc > 50 && now.acc > old.acc * 2 && dt < 20) return null; // a much worse reading, seconds after a good one
  if (d > now.acc + old.acc) return raw; // really somewhere else
  const v = old.v + dt * fast * fast, k = v / (v + now.acc * now.acc);
  return { at: [old.at[0] + k * (now.at[0] - old.at[0]), old.at[1] + k * (now.at[1] - old.at[1])], t: now.t, rough: false,
    acc: Math.max(Math.sqrt((1 - k) * v), now.acc * .7), v: Math.max((1 - k) * v, (now.acc * .35) ** 2) };
}
