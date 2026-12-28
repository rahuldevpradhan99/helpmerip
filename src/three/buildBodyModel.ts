import * as THREE from 'three';
import type { MuscleId } from '../types';

export interface BodyModelHandle {
  group: THREE.Group;
  muscleMeshes: THREE.Mesh[];
  muscleMaterials: Record<MuscleId, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

const BASE_MUSCLE_COLOR = 0xd2cdc3; // Architectural matte limestone-bone
const BASE_STRUCT_COLOR = 0xc2bcb1; // Subtle deeper matte joint/skeletal core
const HEAD_COLOR = 0xc9c3b8;

export const COLOR_PRIMARY = 0xc83223; // Arterial Vermilion
export const COLOR_HOVER = 0xdc5848; // Warm active hover
export const COLOR_SYNERGIST = 0x2c5f8a; // Clinical Slate Blue
export const COLOR_STABILIZER = 0xb56a15; // Warm Ochre

/**
 * Helper to create a sculpted organic tapered ellipsoid mesh aligned along a 3D segment
 * or positioned directly with custom radii and Euler tilt.
 */
function makeBelly(
  rx: number,
  ry: number,
  rz: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  options?: {
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    taperBottom?: number; // <1 narrows bottom
    taperTop?: number; // <1 narrows top
    curveX?: number; // lateral bow
    curveZ?: number; // forward/back bow
    segments?: number;
    muscleId?: MuscleId;
  },
): THREE.Mesh {
  const seg = options?.segments ?? 18;
  const geom = new THREE.SphereGeometry(1, seg, seg);
  const pos = geom.attributes.position;
  const tBot = options?.taperBottom ?? 1;
  const tTop = options?.taperTop ?? 1;
  const cX = options?.curveX ?? 0;
  const cZ = options?.curveZ ?? 0;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    const vy = pos.getY(i);
    let vz = pos.getZ(i);

    // Taper smoothly along Y (-1 bottom to +1 top)
    const u = (vy + 1) * 0.5;
    const scale = tBot + (tTop - tBot) * u;
    vx *= scale;
    vz *= scale;

    // Gentle anatomical bow along vertical axis
    const bow = 1 - vy * vy;
    vx += cX * bow;
    vz += cZ * bow;

    pos.setXYZ(i, vx * rx, vy * ry, vz * rz);
  }
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(x, y, z);
  if (options?.rotX) mesh.rotation.x = options.rotX;
  if (options?.rotY) mesh.rotation.y = options.rotY;
  if (options?.rotZ) mesh.rotation.z = options.rotZ;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (options?.muscleId) {
    mesh.userData = { muscleId: options.muscleId };
  }
  return mesh;
}

/** Add a bone/segment capsule spanning between two 3D points */
function makeSpan(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  muscleId?: MuscleId,
  scaleZ = 1,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geom = new THREE.CapsuleGeometry(radius, Math.max(0.001, len - radius * 1.4), 8, 16);
  if (scaleZ !== 1) geom.scale(1, 1, scaleZ);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (muscleId) mesh.userData = { muscleId };
  return mesh;
}

export function buildBodyModel(): BodyModelHandle {
  const group = new THREE.Group();
  const muscleMeshes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const structMat = new THREE.MeshStandardMaterial({
    color: BASE_STRUCT_COLOR,
    roughness: 0.62,
    metalness: 0.04,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: HEAD_COLOR,
    roughness: 0.55,
    metalness: 0.04,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0xa29c91,
    roughness: 0.72,
    metalness: 0.02,
  });
  materialsToDispose.push(structMat, headMat, seamMat);

  const allMuscleIds: MuscleId[] = [
    'chest', 'front-delts', 'side-delts', 'rear-delts', 'traps', 'upper-back', 'lats', 'lower-back',
    'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves',
  ];

  const muscleMaterials = {} as Record<MuscleId, THREE.MeshStandardMaterial>;
  for (const id of allMuscleIds) {
    const mat = new THREE.MeshStandardMaterial({
      color: BASE_MUSCLE_COLOR,
      roughness: 0.46,
      metalness: 0.06,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    muscleMaterials[id] = mat;
    materialsToDispose.push(mat);
  }

  const add = (m: THREE.Mesh) => {
    group.add(m);
    geometries.push(m.geometry);
    if (m.userData?.muscleId) muscleMeshes.push(m);
  };

  // ==================== 1. INNER STRUCTURAL CORE (Head, Neck, Torso Core, Pelvis, Hands, Feet) ====================
  // Head (cranium + sculpted jaw)
  add(makeBelly(0.088, 0.112, 0.104, 0, 1.675, 0.008, headMat, { taperBottom: 0.76, taperTop: 1.0, segments: 24 }));
  add(makeBelly(0.064, 0.055, 0.068, 0, 1.615, 0.036, headMat, { taperBottom: 0.65, taperTop: 1.0, segments: 18 }));
  // Subtle brow/ear accents
  for (const s of [-1, 1]) {
    add(makeBelly(0.014, 0.028, 0.020, s * 0.088, 1.665, -0.002, seamMat, { segments: 12 }));
  }
  // Neck column + subtle sternocleidomastoid
  add(makeBelly(0.054, 0.095, 0.056, 0, 1.525, -0.004, structMat, { taperBottom: 1.12, taperTop: 0.92 }));
  for (const s of [-1, 1]) {
    add(makeBelly(0.019, 0.068, 0.020, s * 0.026, 1.52, 0.032, seamMat, { rotZ: s * 0.24, rotX: 0.1 }));
  }

  // Ribcage & abdominal core chassis (prevents gaps between paired muscles from any angle)
  add(makeBelly(0.148, 0.215, 0.104, 0, 1.255, -0.002, structMat, { taperBottom: 0.76, taperTop: 1.06, segments: 24 }));
  // Pelvis / Iliac chassis
  add(makeBelly(0.140, 0.105, 0.096, 0, 0.925, -0.004, structMat, { taperBottom: 0.86, taperTop: 0.96, segments: 22 }));
  // Clavicles & sternum ridge
  add(makeBelly(0.015, 0.105, 0.016, 0, 1.32, 0.088, seamMat));
  for (const s of [-1, 1]) {
    add(makeSpan(new THREE.Vector3(0, 1.435, 0.068), new THREE.Vector3(s * 0.185, 1.448, 0.028), 0.015, seamMat));
  }
  // Spine furrow accent (posterior)
  add(makeBelly(0.012, 0.23, 0.014, 0, 1.22, -0.102, seamMat));

  // Knee patellas, elbow sockets, hands, feet
  for (const s of [-1, 1]) {
    // Shoulders inner ball
    add(makeBelly(0.052, 0.052, 0.052, s * 0.202, 1.412, -0.002, structMat));
    // Elbow core
    add(makeBelly(0.036, 0.042, 0.036, s * 0.296, 1.132, -0.01, structMat));
    // Wrist
    add(makeBelly(0.024, 0.026, 0.022, s * 0.362, 0.878, 0.022, structMat));
    // Hand silhouette (palm + thumb + fingers)
    add(makeBelly(0.018, 0.058, 0.038, s * 0.376, 0.816, 0.034, headMat, { rotZ: s * 0.18, rotX: -0.08, taperBottom: 0.82 }));
    add(makeBelly(0.012, 0.028, 0.012, s * 0.354, 0.828, 0.064, headMat, { rotZ: -s * 0.32, rotX: 0.35 }));
    // Knee core & patella cap
    add(makeBelly(0.052, 0.058, 0.052, s * 0.106, 0.482, 0.008, structMat));
    add(makeBelly(0.028, 0.032, 0.022, s * 0.106, 0.488, 0.054, seamMat));
    // Shinbone front crest
    add(makeSpan(new THREE.Vector3(s * 0.106, 0.44, 0.022), new THREE.Vector3(s * 0.112, 0.095, 0.016), 0.036, structMat));
    // Ankle & sculpted athletic foot
    add(makeBelly(0.034, 0.036, 0.038, s * 0.114, 0.078, -0.004, structMat));
    add(makeBelly(0.046, 0.032, 0.112, s * 0.116, 0.030, 0.056, headMat, { taperTop: 0.78, rotY: s * 0.08 }));
    add(makeBelly(0.044, 0.020, 0.040, s * 0.120, 0.020, 0.145, headMat, { rotY: s * 0.08 }));
  }

  // ==================== 2. SCULPTED CLICKABLE MUSCLE GROUPS (18 GROUPS) ====================
  // Helper for left/right symmetrical muscle placement
  for (const s of [-1, 1]) {
    // CHEST (Pectoralis Major — lower sternal sweep + upper clavicular shelf)
    add(makeBelly(0.092, 0.068, 0.048, s * 0.082, 1.325, 0.082, muscleMaterials['chest'], {
      rotZ: -s * 0.14, rotY: s * 0.22, taperBottom: 0.92, taperTop: 0.88, muscleId: 'chest', segments: 20,
    }));
    add(makeBelly(0.078, 0.046, 0.036, s * 0.092, 1.375, 0.072, muscleMaterials['chest'], {
      rotZ: s * 0.16, rotY: s * 0.26, rotX: -0.25, muscleId: 'chest', segments: 18,
    }));

    // FRONT DELTS (Anterior Deltoid)
    add(makeBelly(0.046, 0.068, 0.048, s * 0.188, 1.404, 0.046, muscleMaterials['front-delts'], {
      rotZ: s * 0.22, rotX: 0.14, taperBottom: 0.65, muscleId: 'front-delts', segments: 18,
    }));

    // SIDE DELTS (Lateral Deltoid — wide rounded shoulder cap)
    add(makeBelly(0.048, 0.078, 0.052, s * 0.224, 1.402, 0.002, muscleMaterials['side-delts'], {
      rotZ: s * 0.30, taperBottom: 0.58, taperTop: 0.86, muscleId: 'side-delts', segments: 20,
    }));

    // REAR DELTS (Posterior Deltoid)
    add(makeBelly(0.048, 0.064, 0.046, s * 0.194, 1.396, -0.050, muscleMaterials['rear-delts'], {
      rotZ: s * 0.24, rotY: -s * 0.25, taperBottom: 0.66, muscleId: 'rear-delts', segments: 18,
    }));

    // TRAPS (Upper Trapezius sweeping smoothly from neck base out to clavicle/acromion)
    add(makeBelly(0.088, 0.048, 0.056, s * 0.084, 1.466, -0.024, muscleMaterials['traps'], {
      rotZ: -s * 0.44, rotY: -s * 0.18, taperTop: 0.82, muscleId: 'traps', segments: 18,
    }));

    // UPPER BACK (Rhomboids & Mid/Lower Traps — distinct scapular diamond plate)
    add(makeBelly(0.076, 0.092, 0.042, s * 0.074, 1.335, -0.084, muscleMaterials['upper-back'], {
      rotZ: s * 0.18, rotY: -s * 0.22, taperBottom: 0.72, muscleId: 'upper-back', segments: 18,
    }));

    // LATS (Latissimus Dorsi — broad sweeping V-taper wing visible front, side & back!)
    add(makeBelly(0.076, 0.148, 0.064, s * 0.128, 1.215, -0.046, muscleMaterials['lats'], {
      rotZ: -s * 0.28, rotY: -s * 0.26, taperBottom: 0.56, taperTop: 1.02, muscleId: 'lats', segments: 20,
    }));

    // LOWER BACK (Erector Spinae — twin vertical lumbar columns)
    add(makeBelly(0.046, 0.122, 0.038, s * 0.044, 1.068, -0.084, muscleMaterials['lower-back'], {
      taperBottom: 0.92, taperTop: 0.82, muscleId: 'lower-back', segments: 16,
    }));

    // OBLIQUES (External Obliques wrapping diagonally across flanks)
    add(makeBelly(0.044, 0.105, 0.066, s * 0.120, 1.078, 0.012, muscleMaterials['obliques'], {
      rotZ: s * 0.16, taperBottom: 0.95, taperTop: 0.86, muscleId: 'obliques', segments: 16,
    }));

    // BICEPS (Biceps Brachii — anterior upper arm peak)
    const shPos = new THREE.Vector3(s * 0.206, 1.40, 0.0);
    const elPos = new THREE.Vector3(s * 0.296, 1.132, -0.01);
    const midArm = new THREE.Vector3().lerpVectors(shPos, elPos, 0.56);
    add(makeBelly(0.038, 0.098, 0.042, midArm.x - s * 0.004, midArm.y, midArm.z + 0.024, muscleMaterials['biceps'], {
      rotZ: s * 0.31, rotX: 0.04, taperBottom: 0.72, taperTop: 0.78, muscleId: 'biceps', segments: 18,
    }));

    // TRICEPS (Triceps Brachii — long & lateral heads wrapping posterior upper arm)
    const triPos = new THREE.Vector3().lerpVectors(shPos, elPos, 0.50);
    add(makeBelly(0.042, 0.106, 0.042, triPos.x + s * 0.008, triPos.y, triPos.z - 0.028, muscleMaterials['triceps'], {
      rotZ: s * 0.31, taperBottom: 0.68, taperTop: 0.86, muscleId: 'triceps', segments: 18,
    }));

    // FOREARMS (Brachioradialis & flexors — upper forearm flare narrowing sharply to wrist)
    const wrPos = new THREE.Vector3(s * 0.362, 0.878, 0.022);
    const faPos = new THREE.Vector3().lerpVectors(elPos, wrPos, 0.42);
    add(makeBelly(0.036, 0.128, 0.038, faPos.x, faPos.y, faPos.z, muscleMaterials['forearms'], {
      rotZ: s * 0.24, rotX: -0.11, taperBottom: 0.58, taperTop: 0.96, muscleId: 'forearms', segments: 18,
    }));

    // GLUTES (Gluteus Maximus hemisphere + Medius lateral hip shelf)
    add(makeBelly(0.078, 0.092, 0.076, s * 0.076, 0.904, -0.068, muscleMaterials['glutes'], {
      taperBottom: 0.88, taperTop: 0.82, muscleId: 'glutes', segments: 20,
    }));
    add(makeBelly(0.056, 0.058, 0.052, s * 0.122, 0.962, -0.036, muscleMaterials['glutes'], {
      rotZ: s * 0.26, muscleId: 'glutes', segments: 16,
    }));

    // QUADS (3 sculpted heads: Vastus Lateralis outer sweep, Rectus Femoris ridge, Vastus Medialis teardrop)
    add(makeBelly(0.054, 0.192, 0.054, s * 0.132, 0.692, 0.020, muscleMaterials['quads'], {
      rotZ: s * 0.04, taperBottom: 0.72, taperTop: 0.88, curveX: s * 0.012, muscleId: 'quads', segments: 18,
    }));
    add(makeBelly(0.044, 0.188, 0.048, s * 0.096, 0.706, 0.048, muscleMaterials['quads'], {
      taperBottom: 0.72, taperTop: 0.88, muscleId: 'quads', segments: 18,
    }));
    add(makeBelly(0.038, 0.088, 0.040, s * 0.074, 0.568, 0.038, muscleMaterials['quads'], {
      rotZ: -s * 0.16, taperTop: 0.72, muscleId: 'quads', segments: 16,
    }));

    // HAMSTRINGS (Biceps Femoris + Semitendinosus posterior dual column)
    add(makeBelly(0.046, 0.182, 0.046, s * 0.118, 0.684, -0.044, muscleMaterials['hamstrings'], {
      taperBottom: 0.68, taperTop: 0.90, muscleId: 'hamstrings', segments: 18,
    }));
    add(makeBelly(0.042, 0.176, 0.044, s * 0.078, 0.682, -0.046, muscleMaterials['hamstrings'], {
      taperBottom: 0.66, taperTop: 0.88, muscleId: 'hamstrings', segments: 16,
    }));

    // ADDUCTORS (Inner thigh curved taper)
    add(makeBelly(0.042, 0.156, 0.048, s * 0.056, 0.752, 0.008, muscleMaterials['adductors'], {
      rotZ: s * 0.09, taperBottom: 0.62, taperTop: 1.0, muscleId: 'adductors', segments: 16,
    }));

    // CALVES (Medial + Lateral Gastrocnemius bellies tapering into Achilles tendon)
    add(makeBelly(0.036, 0.106, 0.042, s * 0.132, 0.312, -0.028, muscleMaterials['calves'], {
      taperBottom: 0.54, taperTop: 0.82, muscleId: 'calves', segments: 16,
    }));
    add(makeBelly(0.038, 0.112, 0.046, s * 0.096, 0.320, -0.030, muscleMaterials['calves'], {
      taperBottom: 0.54, taperTop: 0.84, muscleId: 'calves', segments: 16,
    }));
    add(makeSpan(new THREE.Vector3(s * 0.114, 0.255, -0.028), new THREE.Vector3(s * 0.114, 0.088, -0.028), 0.018, muscleMaterials['calves'], 'calves', 1.15));
  }

  // ABS (Rectus Abdominis — 4 paired crisp abdominal segments framed along midline!)
  const abRows = [
    { y: 1.215, ry: 0.034, rx: 0.040, z: 0.092 },
    { y: 1.148, ry: 0.033, rx: 0.038, z: 0.095 },
    { y: 1.080, ry: 0.033, rx: 0.036, z: 0.094 },
    { y: 1.006, ry: 0.040, rx: 0.034, z: 0.088 },
  ];
  for (const s of [-1, 1]) {
    for (const row of abRows) {
      add(makeBelly(row.rx, row.ry, 0.026, s * 0.038, row.y, row.z, muscleMaterials['abs'], {
        taperBottom: 0.92, taperTop: 0.94, muscleId: 'abs', segments: 14,
      }));
    }
  }

  // Lift slightly so feet rest squarely at y = 0
  group.position.y = 0;

  return {
    group,
    muscleMeshes,
    muscleMaterials,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
