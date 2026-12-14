import type { Bone } from 'three';
import type { HeroId } from '../game/types';
import { RigGeometry } from './RigGeometry';

const ink = 0x141c2c,
  carbon = 0x313e52,
  steel = 0x869ab7,
  snow = 0xe7f5ff;
const half = Math.PI / 2;
const liveries = {
  aegis: [0x2053df, snow, 0xff293a, 0x32daff],
  volt: [0xffb400, 0x115979, 0xffed86, 0x42faff],
  bastion: [snow, 0x0bd4a8, 0xff4051, 0x36ffbe],
  rex: [0x7226bb, 0x434172, 0xec6afe, 0xee49ff],
  nightwing: [0xd51542, 0x232136, 0xff5665, 0xff3060],
  aurora: [0xf04c90, 0xfff5e2, 0xffc346, 0xff87d3],
  quarry: [0xa1db0e, 0x293242, 0xffa41b, 0xc3ff47],
  vesper: [0x4542bd, 0x07d0c3, 0xffca52, 0x5dfff3],
  scrapjaw: [0xf45c0e, 0x393844, 0xffb80b, 0xff720a],
};

export function buildRig(id: HeroId) {
  const b = new RigGeometry();
  const part = b.part.bind(b);
  const joint = b.joint.bind(b);
  const [main, trim, accent, glow] = liveries[id];
  const aegis = id === 'aegis',
    volt = id === 'volt',
    medic = id === 'bastion';
  const tank = id === 'rex',
    scout = id === 'scrapjaw',
    stealth = id === 'nightwing';
  const glider = id === 'aurora',
    crawler = id === 'quarry',
    racer = id === 'vesper';
  const air = volt || stealth || glider;
  const heavy = tank || scout || crawler;
  const pelvis = joint('Pelvis');
  const torso = joint('Torso', pelvis);
  const core = joint('EnergonCore', torso);
  const head = joint('Head', torso);
  const visor = joint('VisorOptics', head);
  const pack = joint('BackPack', torso);
  const chassis = joint('AltModeChassisGroup');
  const cowl = joint('Canopy', chassis);

  function disc(
    parent: Bone,
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    lit = false,
  ) {
    part(parent, 'rotor', color, x, y, z, r, d, r, half, 0, 0, lit ? 'light' : 'metal');
  }
  function cross(parent: Bone, x: number, y: number, z: number, size: number) {
    part(parent, 'plate', carbon, x, y, z, size, size * 0.33, 0.017);
    part(parent, 'plate', carbon, x, y, z + 0.003, size * 0.33, size, 0.017);
  }
  function wheel(parent: Bone, x: number, y: number, z: number, r: number, s: number) {
    part(parent, 'rotor', ink, x, y, z, r, 0.19, r, 0, 0, half, 'frame');
    part(parent, 'rotor', steel, x + s * 0.09, y, z, r * 0.72, 0.024, r * 0.72, 0, 0, half);
    part(parent, 'rotor', carbon, x + s * 0.105, y, z, r * 0.59, 0.025, r * 0.59, 0, 0, half);
    part(parent, 'axle', glow, x + s * 0.12, y, z, r * 0.27, 0.018, r * 0.27, 0, 0, half, 'light');
  }
  function barrel(parent: Bone, x: number, y: number, z: number, diameter: number, length: number) {
    part(parent, 'axle', carbon, x, y, z, diameter, length, diameter, half, 0, 0, 'frame');
    part(
      parent,
      'axle',
      main,
      x,
      y,
      z + length * 0.02,
      diameter * 1.17,
      length * 0.48,
      diameter * 1.17,
      half,
    );
    disc(parent, steel, x, y, z + length * 0.43, diameter * 1.12, length * 0.15);
    disc(parent, ink, x, y, z + length * 0.5, diameter * 0.91, 0.025);
    disc(parent, glow, x, y, z + length * 0.52, diameter * 0.53, 0.03, true);
  }

  // Floating pelvic guard, segmented abdomen and a recessed turbine core.
  part(pelvis, 'plate', carbon, 0, 0, 0, 0.62, 0.22, 0.38, 0, 0, 0, 'frame');
  part(pelvis, 'shield', trim, 0, -0.055, 0.16, 0.28, 0.3, 0.16);
  part(pelvis, 'shield', main, 0, -0.04, 0.25, 0.15, 0.2, 0.04);
  part(torso, 'plate', ink, 0, 0.25, 0, 0.46, 0.54, 0.36, 0, 0, 0, 'frame');
  for (let i = 0; i < 3; i++)
    part(
      torso,
      'shield',
      i === 1 ? steel : carbon,
      0,
      0.12 + i * 0.1,
      0.18,
      0.42 + i * 0.045,
      0.17,
      0.1,
      -0.28,
    );
  part(torso, 'plate', trim, 0, 0.51, 0, heavy ? 0.95 : 0.82, 0.45, 0.47);
  part(torso, 'plate', main, 0, 0.62, 0.04, 0.78, 0.28, 0.54);
  part(torso, 'axle', ink, 0, 0.78, 0, 0.3, 0.18, 0.3, 0, 0, 0, 'frame');
  disc(core, ink, 0, 0, 0, 0.31, 0.095);
  disc(core, steel, 0, 0, 0.056, 0.256, 0.04);
  disc(core, carbon, 0, 0, 0.086, 0.2, 0.025);
  disc(core, glow, 0, 0, 0.103, 0.155, 0.029, true);
  disc(core, 0xbafcff, 0, 0, 0.121, 0.078, 0.016, true);
  // A second power spine on the rear keeps the team identifiable from behind.
  part(pack, 'plate', carbon, 0, 0, 0, 0.57, 0.55, 0.29, 0, 0, 0, 'frame');
  part(pack, 'shield', main, 0, 0, -0.1, 0.47, 0.56, 0.14);
  for (let i = 0; i < 3; i++)
    part(
      pack,
      'plate',
      glow,
      0,
      -0.02 + i * 0.08,
      -0.18,
      0.19 + i * 0.038,
      0.036,
      0.02,
      0,
      0,
      0,
      'light',
    );
  if (medic) cross(pack, 0, -0.14, -0.2, 0.15);

  // Visor channels sit underneath the brow. Two-piece lower faceplate with
  // separate mandibles, air intakes and a distinct crest for each pilot.
  part(head, 'plate', main, 0, 0.03, 0, 0.405, 0.38, 0.365);
  part(head, 'shield', ink, 0, -0.034, 0.112, 0.37, 0.31, 0.19, 0, 0, 0, 'frame');
  part(head, 'shield', scout ? ink : trim, 0, -0.101, 0.2, 0.22, 0.18, 0.093, -0.24);
  part(head, 'plate', aegis ? snow : accent, 0, 0.141, 0.064, 0.086, 0.164, 0.291, -0.22);
  part(head, 'shield', glow, 0, 0.13, 0.224, 0.051, 0.07, 0.02, 0, 0, 0, 'light');
  if (medic) cross(head, 0, 0.15, 0.255, 0.11);
  if (scout)
    for (let i = -2; i <= 2; i++)
      part(head, 'fang', snow, i * 0.044, -0.087, 0.249, 0.037, 0.106, 0.017);
  if (tank) disc(visor, glow, 0, 0.01, 0.238, 0.116, 0.036, true);
  // A crest of vanes for the rescue pilot, a miner's lamp and protective
  // goggles for the excavator, and a wraparound mirror visor for the racer.
  if (glider) {
    part(head, 'shield', accent, 0, 0.135, 0.251, 0.122, 0.154, 0.032);
    part(visor, 'shield', snow, 0, 0.146, 0.271, 0.066, 0.089, 0.024, 0, 0, 0, 'light');
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.39;
      part(
        head,
        'plate',
        accent,
        0.416 * Math.sin(a),
        0.399 * Math.cos(a),
        -0.143,
        0.175,
        0.038,
        0.049,
        0,
        0,
        -a,
      );
    }
    part(head, 'blade', trim, 0, 0.256, -0.17, 0.085, 0.293, 0.059);
  } else if (crawler) {
    part(head, 'plate', main, 0, 0.149, 0.055, 0.528, 0.132, 0.468);
    part(head, 'plate', trim, 0, 0.063, 0.22, 0.46, 0.092, 0.218);
    part(head, 'plate', ink, 0, -0.013, 0.248, 0.433, 0.138, 0.061);
    part(visor, 'plate', glow, 0, -0.002, 0.284, 0.36, 0.055, 0.02, 0, 0, 0, 'light');
    disc(head, trim, 0, 0.16, 0.298, 0.164, 0.083);
    disc(visor, accent, 0, 0.16, 0.342, 0.111, 0.022, true);
    for (let i = -1; i <= 1; i++)
      part(head, 'plate', steel, 0, -0.124 + i * 0.033, 0.26, 0.159, 0.015, 0.025);
  } else if (racer) {
    part(head, 'shield', trim, 0, 0.035, 0.15, 0.395, 0.241, 0.179, -0.3);
    part(head, 'plate', ink, 0, 0.016, 0.229, 0.425, 0.132, 0.07, -0.218);
    part(visor, 'brow', glow, 0, 0.012, 0.27, 0.347, 0.071, 0.016, 0, 0, 0, 'light');
    part(head, 'blade', accent, 0, 0.199, -0.091, 0.082, 0.561, 0.083, -1.08);
    part(head, 'shield', main, 0, -0.124, 0.226, 0.173, 0.148, 0.066, -0.22);
  } else if (air) part(head, 'blade', trim, 0, 0.19, -0.04, 0.07, 0.32, 0.19, -0.69);
  const arms = [-1, 1].map((s) => {
    const side = s < 0 ? 'R' : 'L';
    const shoulder = joint('Shoulder' + side, torso);
    const arm = joint('UpperArm' + side, shoulder);
    const fore = joint('Forearm' + side, arm);
    const mount = joint('WeaponMount' + side, fore);
    const hip = joint('Hip' + side, pelvis);
    const thigh = joint('Thigh' + side, hip);
    const shin = joint('Shin' + side, thigh);
    const foot = joint('Foot' + side, shin);
    const wing = joint('Wing' + side, pack);
    const pod = joint('SidePod' + side, chassis);
    const wheelSet = joint('Wheels' + side, pod);

    part(head, 'plate', trim, s * 0.187, -0.019, 0, 0.097, 0.241, 0.205, -0.13, 0, -s * 0.06);
    part(
      head,
      'fang',
      main,
      s * 0.119,
      -0.087,
      0.18,
      s * 0.099,
      0.203,
      0.092,
      0,
      0.13 * s,
      -0.22 * s,
    );
    part(
      head,
      'brow',
      main,
      s * 0.093,
      0.073,
      0.185,
      s * 0.201,
      0.112,
      0.103,
      0,
      0.1 * s,
      0.035 * s,
    );
    part(
      visor,
      'brow',
      glow,
      s * 0.083,
      0.006,
      0.224,
      s * 0.15,
      0.063,
      0.026,
      0,
      0.12 * s,
      0.05 * s,
      'light',
    );
    for (let i = 0; i < 2; i++)
      part(
        head,
        'plate',
        ink,
        s * (0.021 + 0.028 * i),
        -0.118,
        0.25,
        0.012,
        0.056,
        0.009,
        -0.24,
        0,
        0,
        'frame',
      );
    part(head, 'axle', carbon, s * 0.228, 0.007, -0.009, 0.12, 0.046, 0.12, 0, 0, half);
    part(head, 'axle', glow, s * 0.251, 0.007, -0.009, 0.071, 0.015, 0.071, 0, 0, half, 'light');
    if (glider) {
      part(head, 'wing', accent, s * 0.189, 0.133, 0.188, s * 0.328, 0.236, 0.045);
      part(
        head,
        'blade',
        trim,
        s * 0.223,
        0.112,
        -0.039,
        s * 0.157,
        0.511,
        0.07,
        -0.51,
        0,
        -s * 0.245,
      );
    } else if (crawler) {
      part(head, 'plate', trim, s * 0.232, -0.077, 0.056, 0.11, 0.203, 0.22);
      disc(head, accent, s * 0.218, -0.105, 0.171, 0.063, 0.035);
    } else if (racer) {
      part(
        head,
        'blade',
        trim,
        s * 0.19,
        0.095,
        -0.123,
        s * 0.102,
        0.542,
        0.066,
        -1.18,
        0,
        -0.32 * s,
      );
      part(
        head,
        'brow',
        accent,
        s * 0.179,
        0.068,
        0.207,
        s * 0.192,
        0.067,
        0.039,
        0,
        0.2 * s,
        0.186 * s,
      );
    } else if (!scout && !medic) {
      part(
        head,
        'blade',
        tank ? accent : trim,
        s * 0.211,
        0.173,
        0.04,
        s * 0.123,
        tank ? 0.34 : 0.27,
        0.111,
        -0.21,
        0,
        (tank ? -0.6 : -0.32) * s,
      );
      if (aegis)
        part(
          head,
          'blade',
          accent,
          s * 0.108,
          0.17,
          0.212,
          s * 0.123,
          0.182,
          0.026,
          0,
          0,
          -0.48 * s,
        );
    }
    // Raised chest halves, racing stripes and a collar blade.
    part(
      torso,
      'wedge',
      main,
      s * 0.253,
      0.54,
      0.232,
      s * 0.423,
      0.32,
      0.2,
      -0.18,
      0.24 * s,
      0.13 * s,
    );
    part(
      torso,
      'brow',
      aegis ? accent : trim,
      s * 0.261,
      0.622,
      0.352,
      s * 0.365,
      0.146,
      0.039,
      -0.14,
      s * 0.23,
      0.18 * s,
    );
    part(
      torso,
      'plate',
      glow,
      s * 0.266,
      0.565,
      0.36,
      0.188,
      0.031,
      0.034,
      0,
      s * 0.22,
      s * 0.28,
      'light',
    );
    part(
      torso,
      'plate',
      steel,
      s * 0.263,
      0.704,
      -0.012,
      0.21,
      0.076,
      0.409,
      -0.09,
      0.12 * s,
      0.16 * s,
    );
    part(pack, 'axle', carbon, s * 0.228, 0, -0.06, 0.169, 0.63, 0.169, 0.06);
    part(pack, 'axle', glow, s * 0.228, -0.286, -0.08, 0.182, 0.049, 0.182, 0.06, 0, 0, 'light');
    if (glider) {
      // Three overlapping, gilded flight feathers on each independent wing.
      for (let i = 0; i < 3; i++) {
        const x = s * (0.298 + i * 0.095),
          y = 0.29 - i * 0.172,
          angle = -s * (0.22 + i * 0.291);
        part(
          wing,
          'blade',
          i === 1 ? main : trim,
          x,
          y,
          -0.035 * i,
          s * 0.304,
          1.112,
          0.106,
          -0.09,
          0,
          angle,
        );
        part(
          wing,
          'blade',
          accent,
          x,
          y,
          -0.059 - 0.035 * i,
          s * 0.091,
          1.039,
          0.022,
          -0.09,
          0,
          angle,
        );
      }
      part(shoulder, 'wing', accent, s * 0.131, 0.094, 0.151, s * 0.419, 0.492, 0.122);
      part(shoulder, 'wing', trim, s * 0.121, 0.074, 0.199, s * 0.397, 0.463, 0.083);
      part(torso, 'wing', accent, s * 0.229, 0.521, 0.364, s * 0.369, 0.239, 0.038);
      part(
        hip,
        'blade',
        trim,
        s * 0.161,
        -0.197,
        -0.049,
        s * 0.291,
        0.542,
        0.201,
        0,
        0,
        Math.PI + s * 0.379,
      );
    } else if (crawler) {
      // Hydraulic struts and shoulder-mounted lengths of crawler track.
      part(wing, 'rotor', trim, 0, 0.207, 0, 0.209, 0.591, 0.209);
      part(wing, 'rotor', accent, 0, 0.423, 0, 0.217, 0.078, 0.217);
      part(wing, 'axle', steel, 0, 0.532, 0, 0.125, 0.186, 0.125);
      part(shoulder, 'plate', trim, s * 0.128, 0.11, 0.002, 0.451, 0.402, 0.585);
      part(shoulder, 'plate', main, s * 0.129, 0.123, 0.305, 0.441, 0.204, 0.039);
      for (let i = -1; i <= 1; i++) {
        part(
          shoulder,
          'plate',
          ink,
          s * (0.127 + i * 0.104),
          0.124,
          0.328,
          0.061,
          0.17,
          0.018,
          0,
          0,
          -0.294,
        );
        part(shoulder, 'plate', steel, s * 0.127, 0.322, 0.149 * i, 0.406, 0.041, 0.087);
      }
      part(
        torso,
        'plate',
        trim,
        s * 0.289,
        0.564,
        0.341,
        0.296,
        0.233,
        0.085,
        0,
        s * 0.14,
        s * 0.126,
      );
      for (let i = -1; i <= 1; i++)
        part(
          torso,
          'plate',
          main,
          s * 0.288,
          0.558 + i * 0.062,
          0.391,
          0.229,
          0.031,
          0.026,
          0,
          s * 0.14,
          s * 0.126,
        );
    } else if (racer) {
      part(
        wing,
        'blade',
        main,
        s * 0.209,
        0.103,
        -0.063,
        s * 0.285,
        0.861,
        0.153,
        -0.614,
        0,
        -s * 0.53,
      );
      part(
        wing,
        'blade',
        trim,
        s * 0.21,
        0.116,
        -0.153,
        s * 0.154,
        0.896,
        0.029,
        -0.614,
        0,
        -s * 0.53,
      );
      part(
        wing,
        'blade',
        accent,
        s * 0.189,
        0.078,
        -0.163,
        s * 0.059,
        0.771,
        0.029,
        -0.614,
        0,
        -s * 0.53,
      );
      wheel(shoulder, s * 0.193, 0.049, -0.084, 0.385, s);
      part(
        torso,
        'blade',
        accent,
        s * 0.249,
        0.586,
        0.381,
        s * 0.129,
        0.403,
        0.022,
        0,
        s * 0.256,
        -s * 0.789,
      );
      part(shin, 'blade', main, s * 0.181, -0.078, -0.113, s * 0.197, 0.562, 0.12, -0.79);
    } else if (air) {
      const size = stealth ? 1.16 : 0.91;
      part(wing, 'wing', main, s * 0.33, 0.09, 0, s * size, 0.96, 0.092);
      part(wing, 'wing', trim, s * 0.39, 0.115, -0.035, s * size * 0.8, 0.79, 0.07);
      part(
        wing,
        'wing',
        glow,
        s * 0.38,
        0.126,
        -0.08,
        s * size * 0.63,
        0.53,
        0.024,
        0,
        0,
        0,
        'light',
      );
      part(wing, 'blade', trim, s * 0.15, 0.25, 0.02, s * 0.235, 0.68, 0.13, 0, 0, -s * 0.07);
      part(wing, 'wing', main, s * 0.269, -0.26, 0.051, s * 0.75, 0.58, 0.082, 0, 0, -0.35 * s);
    } else if (tank || medic) {
      part(wing, 'plate', trim, 0, 0.11, 0, 0.277, 0.39, 0.455, -0.27);
      if (tank) barrel(wing, 0, 0.25, 0.15, 0.152, 0.7);
      else {
        for (let i = -1; i <= 1; i++) disc(wing, glow, i * 0.069, 0.136, 0.229, 0.05, 0.024, true);
        cross(wing, 0, 0.11, -0.246, 0.15);
      }
    } else if (aegis) {
      part(wing, 'rotor', steel, 0, 0.16, 0, 0.087, 0.58, 0.087);
      part(wing, 'rotor', carbon, 0, 0.403, 0, 0.098, 0.12, 0.098);
    }
    const width = heavy ? 0.51 : air ? 0.353 : 0.43;
    part(shoulder, 'rotor', ink, 0, -0.041, 0, 0.281, 0.264, 0.281, 0, 0, half, 'frame');
    part(
      shoulder,
      'wedge',
      main,
      0.048 * s,
      0.01,
      -0.015,
      s * width,
      0.375,
      0.455,
      -0.05,
      0,
      0.09 * s,
    );
    part(
      shoulder,
      'wedge',
      aegis || tank ? accent : trim,
      0.088 * s,
      0.119,
      0,
      s * width,
      0.184,
      0.491,
      0.01,
      0,
      0.13 * s,
    );
    part(shoulder, 'brow', trim, 0.075 * s, -0.026, 0.218, s * width * 0.8, 0.136, 0.04);
    part(
      shoulder,
      'plate',
      carbon,
      s * 0.184,
      0.021,
      0.022,
      0.298,
      0.137,
      0.02,
      0,
      half,
      0.08 * s,
      'frame',
    );
    for (let i = 0; i < 3; i++)
      part(
        shoulder,
        'plate',
        steel,
        s * (width * 0.49 + 0.094),
        0.071,
        0.085 - i * 0.086,
        0.036,
        0.079,
        0.014,
        0,
        half,
        0.21 * s,
      );
    part(
      shoulder,
      'plate',
      glow,
      0.101 * s,
      0.039,
      -0.256,
      width * 0.61,
      0.046,
      0.023,
      0,
      0,
      0.08 * s,
      'light',
    );
    if (medic) cross(shoulder, 0.05 * s, 0.089, 0.282, 0.162);
    if (heavy && !crawler)
      for (let i = -1; i <= 1; i++)
        part(
          shoulder,
          'fang',
          accent,
          s * (0.1 + 0.08 * i),
          0.262,
          0.022,
          0.097,
          0.25,
          0.119,
          -0.29,
          0,
          Math.PI - s * 0.37,
        );
    part(arm, 'axle', carbon, 0, -0.25, 0, 0.218, 0.36, 0.218, 0, 0, 0, 'frame');
    part(arm, 'plate', trim, 0, -0.234, 0.024, 0.249, 0.186, 0.235);
    part(fore, 'rotor', steel, 0, 0, 0, 0.174, 0.26, 0.174, 0, 0, half);
    part(fore, 'plate', ink, 0, -0.195, 0, 0.248, 0.356, 0.249, 0, 0, 0, 'frame');
    part(fore, 'wedge', main, s * 0.028, -0.183, 0.029, s * (scout ? 0.366 : 0.295), 0.375, 0.305);
    part(fore, 'plate', trim, 0, -0.329, 0, 0.307, 0.083, 0.32);
    part(fore, 'plate', glow, 0, -0.18, 0.197, 0.047, 0.19, 0.015, 0, 0, 0, 'light');
    for (let i = 0; i < 3; i++)
      part(
        fore,
        'plate',
        carbon,
        0.175 * s,
        -0.103 - 0.064 * i,
        0,
        0.175,
        0.026,
        0.027,
        0,
        half,
        0.128 * s,
        'frame',
      );
    part(mount, 'plate', carbon, 0, -0.035, 0, 0.213, 0.18, 0.235, 0, 0, 0, 'frame');
    for (let i = -1; i <= 1; i++)
      part(mount, 'plate', steel, i * 0.055, -0.028, 0.105, 0.049, 0.117, 0.059);
    if (glider) {
      part(
        fore,
        'blade',
        trim,
        s * 0.127,
        -0.099,
        -0.164,
        s * 0.209,
        0.672,
        0.094,
        -0.753,
        0,
        -s * 0.138,
      );
      disc(mount, accent, 0, 0.071, 0.205, 0.251, 0.178);
      disc(mount, glow, 0, 0.071, 0.303, 0.172, 0.028, true);
      disc(mount, snow, 0, 0.071, 0.322, 0.077, 0.022, true);
    } else if (crawler) {
      part(fore, 'plate', trim, 0, -0.174, 0, 0.418, 0.422, 0.406);
      part(fore, 'plate', main, 0, -0.233, 0.131, 0.461, 0.261, 0.209);
      for (let i = -1; i <= 1; i++)
        part(mount, 'fang', steel, 0.119 * i, -0.028, 0.203, 0.111, 0.359, 0.133, 1.49);
      part(mount, 'plate', accent, 0, -0.049, 0.101, 0.389, 0.137, 0.092);
    } else if (racer) {
      part(fore, 'blade', trim, 0.127 * s, 0.004, -0.128, s * 0.138, 0.519, 0.124, -0.94);
      part(mount, 'plate', accent, 0, 0.069, 0.151, 0.22, 0.111, 0.137);
      part(mount, 'delta', trim, 0, 0.091, 0.337, 0.233, 0.468, 0.069, half);
      part(mount, 'delta', glow, 0, 0.127, 0.37, 0.105, 0.487, 0.018, half, 0, 0, 'light');
    } else if (aegis && s === 1) {
      part(fore, 'shield', trim, 0.114, -0.14, 0.11, 0.44, 0.639, 0.209, 0.035, 0.92);
      part(fore, 'shield', main, 0.187, -0.14, 0.17, 0.329, 0.524, 0.071, 0.035, 0.92);
      part(fore, 'shield', accent, 0.232, -0.14, 0.2, 0.142, 0.352, 0.037, 0.035, 0.92);
    } else if (aegis) {
      part(mount, 'plate', accent, 0, -0.021, 0.18, 0.35, 0.094, 0.069, 0, 0, 0.24);
      part(mount, 'delta', steel, 0, -0.021, 0.58, 0.162, 0.784, 0.056, half);
      part(mount, 'delta', glow, 0, 0.014, 0.61, 0.087, 0.807, 0.023, half, 0, 0, 'light');
    } else if (scout) {
      for (let i = -1; i <= 1; i++)
        part(
          mount,
          'blade',
          accent,
          i * 0.102,
          -0.052,
          0.233,
          0.11,
          0.577,
          0.069,
          1.71,
          0,
          -i * 0.17,
        );
    } else if (air && s === 1) {
      part(fore, 'blade', accent, s * 0.129, -0.03, -0.103, 0.155, 0.61, 0.103, -0.58);
    } else if (s === -1) {
      part(mount, 'plate', carbon, -0.031, 0.109, 0.114, 0.127, 0.225, 0.161, 0, 0, 0, 'frame');
      barrel(mount, -0.045, 0.213, 0.251, tank ? 0.332 : 0.168, tank ? 0.825 : 0.553);
    }
    // Floating knee shields and boots are separately articulated during fold.
    part(
      hip,
      'shield',
      main,
      s * 0.072,
      -0.056,
      0.119,
      0.292,
      0.315,
      0.16,
      -0.25,
      -s * 0.31,
      s * 0.18,
    );
    part(thigh, 'axle', carbon, 0, -0.222, 0, 0.252, 0.405, 0.253, 0, 0, 0, 'frame');
    part(thigh, 'plate', trim, 0, -0.231, 0, 0.277, 0.288, 0.276);
    part(shin, 'rotor', ink, 0, 0, 0, 0.25, 0.33, 0.25, 0, 0, half, 'frame');
    part(shin, 'plate', main, 0, -0.243, 0, 0.337, 0.438, 0.364, 0.02);
    part(shin, 'shield', aegis ? accent : trim, 0, -0.09, 0.18, 0.333, 0.352, 0.143, -0.06);
    part(shin, 'plate', glow, 0, -0.107, 0.26, 0.131, 0.037, 0.016, 0, 0, 0, 'light');
    part(shin, 'plate', steel, 0, -0.38, 0, 0.353, 0.091, 0.389);
    part(shin, 'plate', carbon, 0, -0.286, 0.193, 0.179, 0.088, 0.022, 0, 0, 0, 'frame');
    part(shin, 'plate', steel, 0, -0.292, 0.207, 0.142, 0.023, 0.02);
    part(shin, 'plate', glow, 0, -0.25, -0.189, 0.109, 0.039, 0.011, 0, 0, 0, 'light');
    if (!air) wheel(shin, s * 0.144, -0.235, -0.059, 0.316, s);
    else part(shin, 'blade', trim, s * 0.16, -0.127, -0.048, s * 0.123, 0.471, 0.131, -0.33);
    part(foot, 'plate', ink, 0, -0.074, 0.042, 0.378, 0.132, 0.552, 0, 0, 0, 'frame');
    part(foot, 'wedge', main, 0, 0.012, 0.082, s * 0.367, 0.163, 0.492, 0.133);
    part(foot, 'plate', aegis ? accent : trim, 0, -0.023, 0.266, 0.353, 0.099, 0.156, 0.085);

    // Independent wheel bogies, treads or split delta wings fan out as the
    // shoulders lock. They share the pilot's livery and energy channels.
    if (glider) {
      part(pod, 'wing', main, s * 0.69, 0.006, -0.079, s * 1.572, 1.299, 0.118, -half);
      for (let i = 0; i < 3; i++) {
        const x = s * (0.736 - i * 0.113),
          z = -0.08 - i * 0.147,
          angle = -s * (0.812 - i * 0.196);
        part(pod, 'blade', trim, x, 0.039, z, s * 0.292, 1.582, 0.097, -half, 0, angle);
        part(pod, 'blade', accent, x, 0.092, z, s * 0.106, 1.607, 0.034, -half, 0, angle);
      }
      part(
        pod,
        'blade',
        main,
        s * 0.214,
        0.121,
        -0.671,
        s * 0.17,
        0.508,
        0.137,
        -0.784,
        0,
        -s * 0.581,
      );
      part(pod, 'axle', accent, s * 0.321, 0.011, -0.417, 0.237, 0.81, 0.234, half);
      disc(pod, glow, s * 0.321, 0.011, -0.83, 0.159, 0.047, true);
    } else if (racer) {
      for (const z of [-0.778, 0.723]) {
        wheel(wheelSet, s * 0.56, 0.234, z, 0.461, s);
        part(pod, 'plate', main, s * 0.505, 0.463, z, 0.315, 0.132, 0.588, 0.059);
      }
      part(pod, 'wedge', trim, s * 0.548, 0.278, 0.003, s * 0.209, 0.173, 0.961);
      part(pod, 'plate', accent, s * 0.58, 0.189, 0.01, 0.133, 0.054, 1.972);
      part(
        pod,
        'plate',
        glow,
        s * 0.473,
        0.421,
        1.09,
        0.231,
        0.067,
        0.077,
        0,
        0,
        0.162 * s,
        'light',
      );
      part(pod, 'blade', main, s * 0.459, 0.609, -0.804, s * 0.162, 0.464, 0.089, -0.72);
    } else if (air) {
      part(pod, 'wing', main, s * 0.634, 0, -0.261, s * 1.425, 1.36, 0.091, -half);
      part(pod, 'wedge', trim, s * 0.287, 0.039, 0.127, s * 0.232, 0.542, 0.204, half);
      part(pod, 'plate', ink, s * 0.278, 0.047, 0.386, 0.158, 0.088, 0.058, 0, 0, 0, 'frame');
      if (volt)
        part(
          pod,
          'blade',
          trim,
          s * 1.336,
          0.125,
          -0.879,
          s * 0.064,
          0.326,
          0.219,
          -0.415,
          0,
          -0.43 * s,
        );
      else part(pod, 'wing', main, s * 0.382, 0.011, 0.251, s * 0.488, 0.474, 0.068, -half);
      part(pod, 'wing', trim, s * 0.697, 0.015, -0.265, s * 1.207, 1.21, 0.097, -half);
      part(
        pod,
        'wing',
        glow,
        s * 0.729,
        0.063,
        -0.296,
        s * 0.931,
        0.961,
        0.032,
        -half,
        0,
        0,
        'light',
      );
      part(
        pod,
        'blade',
        main,
        s * 0.369,
        0.175,
        -0.611,
        s * 0.114,
        0.604,
        0.321,
        -0.491,
        0,
        -s * (stealth ? 0.639 : 0.217),
      );
      part(
        pod,
        'blade',
        trim,
        s * 0.599,
        0.019,
        -0.549,
        s * 0.337,
        0.792,
        0.117,
        -half,
        0,
        -s * 0.683,
      );
      barrel(pod, s * 0.344, -0.015, -0.441, 0.278, 0.897);
      disc(pod, glow, s * 0.344, -0.015, -0.908, 0.207, 0.04, true);
    } else if (tank || crawler) {
      part(pod, 'plate', ink, s * 0.583, 0.294, 0, 1.975, 0.542, 0.496, 0, half, 0, 'frame');
      for (let i = -2; i <= 2; i++) wheel(wheelSet, s * 0.742, 0.269, i * 0.351, 0.347, s);
      part(pod, 'plate', main, s * 0.582, 0.54, 0, 2.079, 0.242, 0.556, 0, half);
      part(pod, 'plate', glow, s * 0.58, 0.501, 1.064, 0.289, 0.067, 0.027, 0, 0, 0, 'light');
      for (let i = -2; i <= 2; i++)
        part(pod, 'plate', trim, s * 0.604, 0.67, i * 0.277, 0.352, 0.071, 0.18);
    } else {
      const tire = scout ? 0.594 : 0.431;
      const axle = scout ? 0.659 : 0.551;
      wheel(wheelSet, s * axle, tire * 0.51, 0.661, tire, s);
      wheel(wheelSet, s * axle, tire * 0.51, -0.723, tire, s);
      if (aegis) wheel(wheelSet, s * axle, tire * 0.51, -0.277, tire, s);
      part(pod, 'plate', main, s * 0.514, 0.539, 0.099, 1.851, 0.209, 0.257, 0, half);
      part(pod, 'plate', accent, s * 0.492, 0.521, -0.832, 0.214, 0.094, 0.049, 0, 0, 0, 'light');
      part(pod, 'plate', trim, s * 0.482, 0.622, -0.515, 0.224, 0.098, 0.679);
      part(pod, 'plate', trim, s * 0.502, 0.67, 0.67, 0.281, 0.159, 0.642);
      part(pod, 'plate', glow, s * 0.444, 0.601, 1.018, 0.247, 0.095, 0.044, 0, 0, 0, 'light');
      if (aegis) part(pod, 'rotor', steel, s * 0.549, 0.867, 0.013, 0.103, 0.762, 0.103);
      if (scout) part(pod, 'plate', steel, s * 0.337, 0.802, -0.643, 0.055, 0.55, 0.094, -0.41);
    }
    return { s, shoulder, arm, fore, mount, hip, thigh, shin, foot, wing, pod, wheelSet };
  });

  if (glider) {
    part(cowl, 'shield', trim, 0, 0.031, 0.168, 0.781, 1.911, 0.226, -half);
    part(cowl, 'shield', main, 0, 0.112, 0.204, 0.619, 1.691, 0.179, -half);
    part(cowl, 'shield', accent, 0, 0.169, 0.309, 0.475, 1.229, 0.128, -half);
    part(cowl, 'shield', ink, 0, 0.21, 0.211, 0.395, 1.071, 0.145, -half);
    part(cowl, 'shield', glow, 0, 0.259, 0.211, 0.321, 0.865, 0.176, -half, 0, 0, 'light');
  } else if (crawler) {
    part(cowl, 'plate', trim, 0, 0.596, 0, 1.231, 0.491, 1.62);
    part(cowl, 'plate', main, 0, 0.872, -0.194, 0.986, 0.591, 1.068);
    part(cowl, 'plate', ink, 0, 1.002, -0.107, 1.01, 0.281, 0.996, -0.145, 0, 0, 'frame');
    part(cowl, 'plate', main, 0, 1.184, -0.146, 1.122, 0.158, 1.137);
    part(cowl, 'plate', accent, 0, 1.298, -0.142, 0.479, 0.106, 0.181, 0, 0, 0, 'light');
    // Wide toothed dozer scoop and swiveling lift arms.
    part(cowl, 'plate', main, 0, 0.39, 1.168, 1.778, 0.581, 0.201, -0.287);
    part(cowl, 'plate', trim, 0, 0.349, 1.301, 1.64, 0.213, 0.051, -0.287);
    for (let i = -3; i <= 3; i++) {
      part(cowl, 'fang', steel, i * 0.218, 0.129, 1.309, 0.149, 0.212, 0.109, -0.411);
      part(cowl, 'plate', accent, i * 0.209, 0.347, 1.339, 0.111, 0.189, 0.027, -0.287, 0, 0.363);
    }
    for (const s of [-1, 1]) {
      part(cowl, 'plate', steel, s * 0.506, 0.701, 0.788, 0.149, 0.181, 0.834, 0.523);
      part(cowl, 'plate', main, s * 0.852, 0.387, 1.268, 0.091, 0.562, 0.397, -0.249);
      disc(cowl, trim, s * 0.287, 0.919, 0.413, 0.18, 0.118);
      disc(cowl, glow, s * 0.287, 0.919, 0.475, 0.129, 0.033, true);
      part(cowl, 'plate', trim, s * 0.269, 1.268, 0.189, 0.269, 0.032, 0.311);
      part(cowl, 'plate', main, s * 0.219, 0.844, 0.597, 0.288, 0.089, 0.329);
    }
  } else if (racer) {
    part(cowl, 'plate', ink, 0, 0.229, 0, 1.178, 0.197, 2.088, 0, 0, 0, 'frame');
    part(cowl, 'plate', main, 0, 0.423, -0.012, 1.087, 0.269, 2.155, 0.051);
    part(cowl, 'plate', trim, 0, 0.558, -0.078, 0.841, 0.236, 1.129, 0.097);
    part(cowl, 'plate', ink, 0, 0.661, -0.119, 0.814, 0.302, 0.922, 0.242, 0, 0, 'frame');
    part(cowl, 'plate', main, 0, 0.853, -0.316, 0.748, 0.073, 0.532, 0.096);
    part(cowl, 'plate', trim, 0, 0.182, 1.094, 1.25, 0.076, 0.138);
    part(cowl, 'plate', trim, 0, 0.808, -0.962, 1.417, 0.087, 0.237, -0.226);
    for (const s of [-1, 1]) {
      part(cowl, 'plate', accent, s * 0.175, 0.534, 0.773, 0.087, 0.025, 0.594, 0.051);
      part(cowl, 'plate', ink, s * 0.242, 0.321, 1.05, 0.427, 0.1, 0.049);
      part(cowl, 'plate', glow, s * 0.377, 0.435, -1.081, 0.286, 0.041, 0.042, 0, 0, 0, 'light');
    }
  } else if (air) {
    part(cowl, 'delta', main, 0, 0, 0.322, 0.786, 2.247, 0.206, half);
    part(cowl, 'delta', trim, 0, 0.068, 0.721, 0.398, 1.476, 0.121, half);
    part(cowl, 'shield', ink, 0, 0.163, 0.267, 0.388, 0.831, 0.215, -half);
    part(cowl, 'shield', glow, 0, 0.25, 0.287, 0.286, 0.646, 0.143, -half, 0, 0, 'light');
  } else if (tank) {
    part(cowl, 'plate', trim, 0, 0.662, 0, 1.158, 0.44, 1.717);
    part(cowl, 'plate', main, 0, 0.977, -0.091, 0.967, 0.384, 0.91);
    barrel(cowl, 0, 0.977, 0.676, 0.237, 1.388);
    part(cowl, 'plate', glow, 0, 1.169, -0.158, 0.408, 0.051, 0.24, 0, 0, 0, 'light');
    for (const s of [-1, 1]) {
      part(cowl, 'plate', trim, s * 0.341, 1.034, 0.225, 0.139, 0.129, 0.421);
      disc(cowl, glow, s * 0.341, 1.038, 0.445, 0.069, 0.015, true);
      part(
        cowl,
        'plate',
        carbon,
        s * 0.501,
        0.936,
        -0.171,
        0.517,
        0.142,
        0.042,
        0,
        half,
        0,
        'frame',
      );
    }
  } else {
    part(cowl, 'plate', carbon, 0, 0.373, 0, 1.014, 0.304, 1.89, 0, 0, 0, 'frame');
    part(cowl, 'plate', main, 0, 0.637, 0.344, 1.055, 0.368, 1.304);
    part(cowl, 'plate', trim, 0, 0.48, 1.013, 1.157, 0.13, 0.117);
    for (const s of [-1, 1])
      part(cowl, 'plate', aegis ? accent : trim, s * 0.24, 0.842, 0.773, 0.132, 0.029, 0.383);
    part(cowl, 'plate', ink, 0, 0.634, 0.997, 0.542, 0.297, 0.102, 0, 0, 0, 'frame');
    for (let i = -1; i <= 1; i++)
      part(cowl, 'plate', steel, 0, 0.632 + i * 0.079, 1.057, 0.445, 0.023, 0.013);
    for (const s of [-1, 1]) {
      part(cowl, 'plate', accent, s * 0.394, 0.396, -0.962, 0.165, 0.074, 0.029, 0, 0, 0, 'light');
      part(cowl, 'plate', trim, s * 0.564, 0.604, 0.012, 0.409, 0.143, 0.05, 0, half);
    }
    const roof = scout ? 0.957 : 1.168;
    part(cowl, 'plate', main, 0, roof - 0.236, 0.163, 0.986, 0.502, 0.807);
    part(cowl, 'plate', ink, 0, roof - 0.202, 0.199, 1.005, 0.285, 0.789, -0.225, 0, 0, 'frame');
    part(cowl, 'plate', 0x3379a3, 0, roof - 0.195, 0.565, 0.821, 0.231, 0.091, -0.225);
    part(cowl, 'plate', trim, 0, roof - 0.201, 0.62, 0.043, 0.266, 0.044, -0.225);
    part(cowl, 'plate', trim, 0, roof, 0.153, 1.045, 0.136, 0.805);
    if (medic) {
      part(cowl, 'plate', main, 0, 0.772, -0.503, 1.073, 0.964, 0.974);
      part(cowl, 'plate', accent, 0, 1.263, 0.326, 0.59, 0.133, 0.196, 0, 0, 0, 'light');
      cross(cowl, 0, 0.891, -1.02, 0.446);
      for (const s of [-1, 1]) {
        part(cowl, 'plate', trim, s * 0.569, 0.951, -0.536, 0.142, 0.402, 0.035, 0, half);
        part(cowl, 'plate', trim, s * 0.569, 0.951, -0.536, 0.402, 0.142, 0.038, 0, half);
      }
    }
    if (scout) part(cowl, 'plate', accent, 0, 1.061, -0.782, 1.381, 0.106, 0.288, -0.14);
    if (aegis) {
      part(cowl, 'plate', carbon, 0, 0.733, -0.565, 0.815, 0.139, 0.665, 0, 0, 0, 'frame');
      for (let i = -2; i <= 2; i++)
        part(cowl, 'plate', steel, 0, 0.801, -0.565 + i * 0.103, 0.646, 0.028, 0.052);
      part(cowl, 'plate', ink, 0, 0.987, -0.231, 0.615, 0.178, 0.033, 0, 0, 0, 'frame');
    }
  }
  return {
    ...b.build(id),
    root: b.root,
    pelvis,
    torso,
    head,
    core,
    pack,
    chassis,
    cowl,
    arms,
    air,
  };
}
