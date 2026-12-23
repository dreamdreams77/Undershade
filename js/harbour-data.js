// Chapter two: the harbour past the bell tower. Plain data and ground shapes only (no drawing), so the shadow puzzle
// can be checked outside the browser. Boxes are [x0, y0, z0, x1, y1, z1]; ground boxes are [x0, z0, x1, z1].
export const HB = { x0: 45.8, x1: 63.6, z0: -16.2, z1: 7.4 };            // where Wick can walk in chapter two
export const PIER = [50.4, -5.0, 52.2, 2.0];                              // the stone pier out from the wharf
export const ROCK = [51.4, -16.6, 60.6, -10.4];                           // the lighthouse rock
export const LH = { x: 57.4, z: -13.6, r: 1.55, h: 8.6 };                 // the lighthouse tower
const inB = (x, z, b) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];
export const harbourLand = (x, z) => inB(x, z, PIER) || inB(x, z, ROCK);
export const harbourSea = (x, z) => x >= 48 && z <= -2 && z > -30 && !harbourLand(x, z);
// shadow casters: a stack of crates at the pier's end, two mooring posts out in the water, and the lighthouse itself
export const HOCC = {
  crates: [50.55, -1, -1.9, 52.05, 1.9, -1.0],
  post1: [53.1, -1, -6.4, 54.0, 2.3, -5.5],
  post2: [50.9, -1, -8.7, 51.6, 2.3, -8.0],
  tower: [LH.x - LH.r * .9, 0, LH.z - LH.r * .9, LH.x + LH.r * .9, LH.h, LH.z + LH.r * .9],
};
// lamps: [id, base x, base z, post height, arm, shadow radius, colour]
export const HLAMPS = [
  ['HW', 47.6, 3.6, 1.75, .32, 7.0, 'amber'],      // the wharf lamp by the boathouse
  ['PA', 50.8, 2.9, 1.75, .32, 10.6, 'amber'],     // the pier lamp: the crates' amber shadow runs out along the pier
  ['PR', 57.4, 3.0, 1.75, -.32, 13.5, 'rose'],     // the net-loft lamp: the first mooring post's rose shadow
  ['PS', 47.0, -2.9, 1.75, .32, 9.8, 'sea'],      // the old customs lamp across the water, still burning: the second post's sea-blue shadow
];
