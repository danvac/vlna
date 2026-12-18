import { interactIH } from "./physics.js";

function approx(a, b, eps = 1e-9) {
  if (Math.abs(a - b) > eps) throw new Error(`expected ${b}, got ${a}`);
}

// Equal steel elements: hammer I=0, H=m v against rest anvil
const m = 2;
const v = 10;
const H = m * v;
const r = interactIH(0, H, m, 0, 0, m);
approx(r.I, (m * v) / 2);
approx(r.H1, (m * v) / 2);
approx(r.H2, (m * v) / 2);

// Quiescent equal media, right-going: σ=Z u ⇒ I = H
// I=H=1, m1=m2=1 → should pass through: I*=1, H1=1, H2=0? 
// Right-going in left only: I10=H10=1, right 0.
// I* = [1*(1+1)+1*(0-0)]/2 = 1
// H1 = [1*(1+1-0+0)]/2 = 1
// H2 = [1*(1+1)]/2 = 1
// After interaction both have I=1, u=H/m=1 on both — that's a transmitted pair, left still compressed.
const eq = interactIH(1, 1, 1, 0, 0, 1);
approx(eq.I, 1);
approx(eq.H1, 1);
approx(eq.H2, 1);

console.log("physics checks OK");
