// Chapter three: the salt marsh past the harbour. Plain data and ground shapes only (no drawing), so the three shadow
// crossings can be checked outside the browser. Boxes are [x0, y0, z0, x1, y1, z1]; ground boxes are [x0, z0, x1, z1].
export const MB = { x0: 70.2, x1: 98.6, z0: -12.6, z1: 7.6 };             // where Wick can walk in chapter three
export const MX0 = 70;                                                    // east of this, the marsh is water unless it is land
export const LAND = {
  landing: [66, 2.2, 75.2, 8.4],      // the end of the harbour wharf, crumbling into a peat bank
  islet: [78.4, -1.6, 85.2, 7.0],     // the keeper's islet
  east: [88.6, -2.2, 100, 8.4],       // the east bank, with the old windpump
  mound: [91.0, -12.4, 97.4, -6.6],   // the Fen Light's mound
};
const inB = (x, z, b) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];
export const marshLand = (x, z) => x >= MX0 && Object.values(LAND).some(b => inB(x, z, b));
export const marshWater = (x, z) => x >= MX0 && !marshLand(x, z);
// the drowned causeway the Lantern Warden wades along, just under the water
export const CAUSE = { x0: 75.4, x1: 87.2, z: -4.2, w: 1.1 };
export const WROUTE = [[76.0, -4.2], [86.4, -4.2]];
// shadow casters
export const MOCC = {
  creels: [73.0, 0, 3.9, 73.8, 1.0, 5.3],        // eel creels stacked on the landing: crossing one
  rack: [83.4, 0, -0.1, 84.3, 1.5, 1.5],          // the keeper's reed-drying rack on the islet: crossing two
  hut: [80.0, 0, 4.4, 82.0, 2.0, 6.4],            // the keeper's reed hut
  pump: [92.3, 0, -1.2, 93.5, 4.6, -0.2],         // the old windpump on the east bank: crossing three (amber)
  marker: [95.7, -1, -3.7, 96.3, 2.4, -3.1],      // a channel marker out in the water: crossing three (sea-blue)
};
// lamps: [id, base x, base z, post height, arm, shadow radius, colour, peat (seconds of burn, 0 = keeps burning)]
export const MLAMPS = [
  ['K1', 71.2, 4.6, 1.6, .3, 10.0, 'amber', 30],     // a peat lamp on the landing
  ['KC', 83.5, 4.0, 1.2, .22, 3.0, 'sea', 0],        // the keeper's own lamp, the small light that answered the lighthouse
  ['K2', 81.0, .7, 1.75, .3, 10.0, 'rose', 0],      // the rose lamp on the islet
  ['K3', 92.9, 1.9, 1.6, -.3, 7.2, 'amber', 30],     // a peat lamp by the windpump
  ['KS', 98.0, -1.2, 1.75, -.32, 9.0, 'sea', 0],     // the old channel lamp on the east bank, still burning sea-blue
];
export const FEN = { x: 94.2, z: -9.4 };             // the Fen Light, on its mound
export const WLAMP = { R: 7.4, h: 2.55 };            // the Lantern Warden's pale lamp: reach, and height of its flame above his feet
