import * as THREE from 'three';
import { EnvironmentQuality, SceneObject } from '../types/studio';
import { ProceduralTextureSet } from './textures';

export interface CityEnvironmentHandle {
  group: THREE.Group;
  lampEmissives: THREE.MeshStandardMaterial[];
  windowEmissives: THREE.MeshStandardMaterial[];
  fountainRings: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Builds the static stylized city ground, plaza, road avenue, sidewalks,
 * distant skyline ring (GPU InstancedMesh), and perimeter park trees.
 */
export function buildCityEnvironment(
  textures: ProceduralTextureSet,
  quality: EnvironmentQuality
): CityEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const lampEmissives: THREE.MeshStandardMaterial[] = [];
  const windowEmissives: THREE.MeshStandardMaterial[] = [];
  const fountainRings: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Extended terrain ground so outdoor city never floats in a void
  const ground = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(140, 48)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#5c7252', roughness: 0.96, metalness: 0 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  group.add(ground);

  // Central Plaza deck (offset Y to avoid Z-fighting)
  const plaza = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24, 0.04, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.plazaColor,
        bumpMap: textures.plazaBump,
        bumpScale: 0.025,
        color: '#ffffff',
        roughness: 0.85,
        metalness: 0.02,
      })
    )
  );
  plaza.position.set(0, -0.02, -2.2);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Market Avenue asphalt road
  const road = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(110, 0.04, 7.6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.roadColor,
        color: '#ffffff',
        roughness: 0.92,
        metalness: 0.04,
      })
    )
  );
  road.position.set(0, -0.015, 10.2);
  road.receiveShadow = true;
  group.add(road);

  // North & South Sidewalks
  const swMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalkColor,
      color: '#ffffff',
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const swN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(110, 0.08, 2.2)), swMat);
  swN.position.set(0, 0.02, 5.8);
  swN.receiveShadow = true;
  const swS = swN.clone();
  swS.position.z = 14.8;
  group.add(swN, swS);

  // Instanced distant skyline silhouette ring for rich depth in 1 draw call
  const blockCount = quality === 'compact' ? 18 : quality === 'standard' ? 32 : 48;
  const winMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.windowColor,
      emissiveMap: textures.windowEmissive,
      emissive: new THREE.Color('#ffd391'),
      emissiveIntensity: 0.45,
      color: '#ffffff',
      roughness: 0.72,
      metalness: 0.12,
    })
  );
  windowEmissives.push(winMat);

  const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const skylineInst = new THREE.InstancedMesh(bGeo, winMat, blockCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const palette = ['#d5cfc4', '#bfc7d1', '#cfc0b0', '#b7c4bd', '#d4c3b8'];

  for (let i = 0; i < blockCount; i++) {
    const angle = (i / blockCount) * Math.PI * 2;
    const radius = i % 2 === 0 ? 44 + (i % 5) * 4 : 62 + (i % 4) * 5;
    // Keep front-south sightline lower so establishing camera never clips
    const isFront = Math.sin(angle) > 0.72 && Math.abs(Math.cos(angle)) < 0.65;
    const h = isFront ? 5 + (i % 3) * 2.5 : 10 + ((i * 7) % 18);
    const w = 6 + (i % 4) * 1.8;
    const d = 6 + ((i * 3) % 4) * 1.5;
    dummy.position.set(Math.cos(angle) * radius, h / 2 - 0.1, Math.sin(angle) * radius - 8);
    dummy.rotation.set(0, (i % 4) * 0.2, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    skylineInst.setMatrixAt(i, dummy.matrix);
    tint.set(palette[i % palette.length]);
    skylineInst.setColorAt(i, tint);
  }
  skylineInst.instanceMatrix.needsUpdate = true;
  if (skylineInst.instanceColor) skylineInst.instanceColor.needsUpdate = true;
  skylineInst.computeBoundingSphere();
  skylineInst.receiveShadow = true;
  group.add(skylineInst);

  // Instanced background park trees around outer ring
  if (quality !== 'compact') {
    const treeCount = quality === 'detailed' ? 28 : 14;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.28, 1.8, 7));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b4c33', roughness: 0.9 }));
    const foliageGeo = trackGeo(new THREE.IcosahedronGeometry(1.15, 0));
    const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4f8245', roughness: 0.85 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);

    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2;
      const r = 24 + (i % 3) * 5;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r - 4;
      // Skip the road strip
      const finalZ = tz > 4 && tz < 16 ? tz + 14 : tz;
      const sc = 0.85 + (i % 4) * 0.14;
      dummy.position.set(tx, 0.9 * sc, finalZ);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.35 * sc, finalZ);
      dummy.scale.set(sc * 1.1, sc * 0.95, sc * 1.05);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      tint.set(i % 2 === 0 ? '#508247' : '#63944e');
      crowns.setColorAt(i, tint);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
  }

  return {
    group,
    lampEmissives,
    windowEmissives,
    fountainRings,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Builds an editable composite 3D scene object (3-12 distinct parts each)
 * anchored cleanly at bottom-center (y = 0).
 */
export function buildSceneObjectMesh(
  obj: SceneObject,
  textures: ProceduralTextureSet,
  contactShadowTex: THREE.Texture
): { group: THREE.Group; lampMat?: THREE.MeshStandardMaterial; windowMat?: THREE.MeshStandardMaterial; waterRing?: THREE.Mesh; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = `obj:${obj.id}`;
  let lampMat: THREE.MeshStandardMaterial | undefined;
  let windowMat: THREE.MeshStandardMaterial | undefined;
  let waterRing: THREE.Mesh | undefined;

  const baseMat = trackMat(new THREE.MeshStandardMaterial({ color: obj.color, roughness: 0.78, metalness: 0.05 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: obj.accentColor, roughness: 0.55, metalness: 0.12 }));

  const addShadow = (radius: number) => {
    const s = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(radius, 20)),
      trackMat(new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.48 }))
    );
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.014;
    group.add(s);
  };

  switch (obj.type) {
    case 'building_tower': {
      windowMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.windowColor,
          emissiveMap: textures.windowEmissive,
          emissive: new THREE.Color('#ffd391'),
          emissiveIntensity: 0.45,
          color: obj.color,
          roughness: 0.7,
          metalness: 0.15,
        })
      );
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 13, 5.4)), windowMat);
      body.position.y = 6.5;
      body.castShadow = true;
      body.receiveShadow = true;
      const lobby = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 2.2, 5.6)), trackMat(new THREE.MeshStandardMaterial({ color: '#5c636e', roughness: 0.72, metalness: 0.1 })));
      lobby.position.y = 1.1;
      const lobbyGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.4, 0.18)), trackMat(new THREE.MeshStandardMaterial({ color: '#2b475e', emissive: '#ffcf86', emissiveIntensity: 0.2, roughness: 0.18, metalness: 0.3 })));
      lobbyGlass.position.set(0, 1.0, 2.82);
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.18, 1.1)), accentMat);
      canopy.position.set(0, 2.0, 3.25);
      const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 0.45, 5.8)), accentMat);
      cornice.position.y = 13.1;
      const roofUnit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.3, 2.2)), trackMat(new THREE.MeshStandardMaterial({ color: '#4c5460', roughness: 0.6, metalness: 0.35 })));
      roofUnit.position.set(0.8, 13.9, -0.4);
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 2.8, 8)), accentMat);
      spire.position.set(-1.3, 14.5, 0);
      group.add(body, lobby, lobbyGlass, canopy, cornice, roofUnit, spire);
      break;
    }
    case 'cafe':
    case 'shop': {
      windowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#5a7e99',
          emissive: new THREE.Color('#ffcf86'),
          emissiveIntensity: 0.35,
          roughness: 0.18,
          metalness: 0.25,
        })
      );
      const shell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 4.4, 5.0)), baseMat);
      shell.position.y = 2.2;
      shell.castShadow = true;
      shell.receiveShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.35, 5.4)), accentMat);
      roof.position.y = 4.55;
      const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.0, 0.16)), windowMat);
      glass.position.set(0, 1.35, 2.52);
      const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 0.18, 1.6)), accentMat);
      awning.position.set(0, 2.65, 3.1);
      awning.rotation.x = 0.24;
      awning.castShadow = true;
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.55, 0.2)), trackMat(new THREE.MeshStandardMaterial({ color: '#242933', roughness: 0.4 })));
      sign.position.set(0, 3.45, 2.58);
      const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 2.1, 0.2)), trackMat(new THREE.MeshStandardMaterial({ color: '#473629', roughness: 0.65 })));
      door.position.set(-1.6, 1.05, 2.53);
      group.add(shell, roof, glass, awning, sign, door);
      break;
    }
    case 'house': {
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4, 3.4, 4.6)), baseMat);
      body.position.y = 1.7;
      body.castShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 2.3, 4)), accentMat);
      roof.position.y = 4.55;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 1.6, 0.7)), trackMat(new THREE.MeshStandardMaterial({ color: '#7a5244', roughness: 0.9 })));
      chimney.position.set(1.3, 4.5, -0.6);
      const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 1.9, 0.16)), accentMat);
      door.position.set(0, 0.95, 2.32);
      group.add(body, roof, chimney, door);
      break;
    }
    case 'fountain': {
      const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15, 2.3, 0.48, 24)), baseMat);
      rim.position.y = 0.24;
      rim.receiveShadow = true;
      rim.castShadow = true;
      const water = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.9, 1.9, 0.36, 24)),
        trackMat(new THREE.MeshPhysicalMaterial({ color: obj.accentColor, roughness: 0.12, metalness: 0.08, clearcoat: 1 }))
      );
      water.position.y = 0.26;
      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 1.25, 16)), baseMat);
      pillar.position.y = 0.68;
      pillar.castShadow = true;
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 0.35, 0.3, 18)), baseMat);
      bowl.position.y = 1.32;
      waterRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(1.15, 0.04, 6, 24)),
        trackMat(new THREE.MeshBasicMaterial({ color: '#b7eefc', transparent: true, opacity: 0.65 }))
      );
      waterRing.rotation.x = Math.PI / 2;
      waterRing.position.y = 0.48;
      group.add(rim, water, pillar, bowl, waterRing);
      break;
    }
    case 'tree': {
      addShadow(1.3);
      const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.85, 8)), accentMat);
      trunk.position.y = 0.92;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(1.12, 1)), baseMat);
      c1.position.set(0, 2.55, 0);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.8, 1)), trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(obj.color).offsetHSL(0.02, 0.05, 0.05), roughness: 0.85 })));
      c2.position.set(0.65, 2.25, 0.3);
      const c3 = c2.clone();
      c3.position.set(-0.6, 2.3, -0.35);
      group.add(trunk, c1, c2, c3);
      break;
    }
    case 'streetlight': {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 4.1, 8)), baseMat);
      pole.position.y = 2.05;
      pole.castShadow = true;
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.08, 0.08)), baseMat);
      arm.position.set(0.42, 4.05, 0);
      lampMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fff1d1',
          emissive: new THREE.Color(obj.accentColor),
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 12)), lampMat);
      bulb.position.set(0.82, 3.92, 0);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.14, 12)), baseMat);
      cap.position.set(0.82, 4.1, 0);
      group.add(pole, arm, bulb, cap);
      break;
    }
    case 'bench': {
      addShadow(0.95);
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.1, 0.56)), baseMat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.48, 0.09)), baseMat);
      back.position.set(0, 0.78, -0.24);
      back.rotation.x = -0.15;
      const legGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.46, 0.48));
      const l1 = new THREE.Mesh(legGeo, accentMat);
      l1.position.set(-0.7, 0.23, 0);
      const l2 = l1.clone();
      l2.position.x = 0.7;
      group.add(seat, back, l1, l2);
      break;
    }
    case 'car': {
      addShadow(1.6);
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.65, 3.85)), trackMat(new THREE.MeshPhysicalMaterial({ color: obj.color, roughness: 0.28, metalness: 0.45, clearcoat: 0.8 })));
      body.position.y = 0.62;
      body.castShadow = true;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.58, 0.58, 2.05)), trackMat(new THREE.MeshStandardMaterial({ color: '#2b3e52', roughness: 0.15, metalness: 0.35 })));
      cabin.position.set(0, 1.18, -0.15);
      cabin.castShadow = true;
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14));
      const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.9 }));
      [
        [-0.92, 0.32, 1.15],
        [0.92, 0.32, 1.15],
        [-0.92, 0.32, -1.15],
        [0.92, 0.32, -1.15],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, wy, wz);
        group.add(w);
      });
      const hlMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff3d4', emissive: '#ffdf9a', emissiveIntensity: 0.8 }));
      const tlMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d93829', emissive: '#ff3a28', emissiveIntensity: 0.65 }));
      const hlGeo = trackGeo(new THREE.BoxGeometry(0.35, 0.14, 0.08));
      const hl1 = new THREE.Mesh(hlGeo, hlMat);
      hl1.position.set(-0.6, 0.66, 1.94);
      const hl2 = hl1.clone();
      hl2.position.x = 0.6;
      const tl1 = new THREE.Mesh(hlGeo, tlMat);
      tl1.position.set(-0.6, 0.66, -1.94);
      const tl2 = tl1.clone();
      tl2.position.x = 0.6;
      group.add(body, cabin, hl1, hl2, tl1, tl2);
      break;
    }
    case 'cat': {
      addShadow(0.32);
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 12)), baseMat);
      body.scale.set(0.9, 0.85, 1.45);
      body.position.set(0, 0.2, 0);
      body.castShadow = true;
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 12, 12)), baseMat);
      head.position.set(0, 0.36, 0.18);
      const earGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.09, 4));
      const eL = new THREE.Mesh(earGeo, baseMat);
      eL.position.set(-0.075, 0.47, 0.18);
      const eR = eL.clone();
      eR.position.x = 0.075;
      const chestPatch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), accentMat);
      chestPatch.position.set(0, 0.22, 0.18);
      const tail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.032, 0.34, 8)), baseMat);
      tail.position.set(0, 0.3, -0.26);
      tail.rotation.x = -0.55;
      group.add(body, head, eL, eR, chestPatch, tail);
      break;
    }
    case 'box':
    default: {
      addShadow(0.5);
      const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.75, 0.75)), baseMat);
      crate.position.y = 0.375;
      crate.castShadow = true;
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.12, 0.78)), accentMat);
      band.position.y = 0.375;
      group.add(crate, band);
      break;
    }
  }

  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  group.visible = obj.visible;

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData = { pickType: 'object', targetId: obj.id };
    }
  });

  return {
    group,
    lampMat,
    windowMat,
    waterRing,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
