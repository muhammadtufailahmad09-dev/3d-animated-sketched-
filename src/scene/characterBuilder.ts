import * as THREE from 'three';
import { BoneName, CharacterState, FacialControls, SkeletonPose } from '../types/studio';

export interface CharacterRigHandle {
  id: string;
  root: THREE.Group;
  rigOverlay: THREE.Group;
  selectionRing: THREE.Mesh;
  bones: Partial<Record<BoneName, THREE.Group>>;
  faceRefs: {
    browLeft: THREE.Mesh;
    browRight: THREE.Mesh;
    eyeLeft: THREE.Group;
    eyeRight: THREE.Group;
    lidLeft: THREE.Mesh;
    lidRight: THREE.Mesh;
    mouthGroup: THREE.Group;
    mouthInner: THREE.Mesh;
    lipUpper: THREE.Mesh;
    lipLower: THREE.Mesh;
    cheekLeft: THREE.Mesh;
    cheekRight: THREE.Mesh;
  };
  appearanceKey: string;
  dispose: () => void;
}

export function getAppearanceKey(c: CharacterState): string {
  return JSON.stringify(c.appearance);
}

/**
 * Builds an articulated stylized humanoid 3D character with composite anatomy,
 * clothing details, hair, accessories, facial morphable controls, contact shadow,
 * selection ring, and toggleable rig visualization pins.
 */
export function buildCharacterRig(
  state: CharacterState,
  contactShadowTex: THREE.Texture
): CharacterRigHandle {
  const { appearance } = state;
  const seg = appearance.lod === 'low' ? 8 : appearance.lod === 'medium' ? 12 : 18;

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.skinColor, roughness: 0.68, metalness: 0.02 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.72, metalness: 0.04 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.78, metalness: 0.05 }));
  const accentClothMat = trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(appearance.shirtColor).multiplyScalar(0.75), roughness: 0.65, metalness: 0.1 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.pantsColor, roughness: 0.84, metalness: 0.02 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.shoesColor, roughness: 0.48, metalness: 0.08 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#22262d', roughness: 0.85, metalness: 0.05 }));
  const eyeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f4f6f9', roughness: 0.18, metalness: 0.0 }));
  const irisMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.eyeColor, roughness: 0.15, metalness: 0.05 }));
  const pupilMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0f1218', roughness: 0.1, metalness: 0.0 }));
  const lipMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b4625a', roughness: 0.55, metalness: 0.0 }));
  const mouthDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3b181c', roughness: 0.9 }));
  const cheekMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e27d75', roughness: 0.8, transparent: true, opacity: 0.15 }));
  const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.25, metalness: 0.85 }));

  const root = new THREE.Group();
  root.name = `char:${state.id}`;
  root.userData = { pickType: 'character', targetId: state.id };

  // Soft grounded contact shadow
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.55, 24)),
    trackMat(new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72 }))
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // Selection ring (visible when selected)
  const selectionRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.5, 0.58, 32)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }))
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.025;
  selectionRing.visible = false;
  root.add(selectionRing);

  const scaleWrap = new THREE.Group();
  const bs = appearance.buildScale;
  const hs = appearance.heightScale;
  scaleWrap.scale.set(bs, hs, bs);
  root.add(scaleWrap);

  const bones: Partial<Record<BoneName, THREE.Group>> = {};
  const rigPins: THREE.Object3D[] = [];
  const rigOverlay = new THREE.Group();
  rigOverlay.visible = false;
  scaleWrap.add(rigOverlay);

  const pinGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 10));
  const pinMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true, opacity: 0.9 }));

  const makeBone = (name: BoneName, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.name = `bone:${name}`;
    g.position.set(x, y, z);
    parent.add(g);
    bones[name] = g;
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.renderOrder = 20;
    g.add(pin);
    pin.visible = false;
    rigPins.push(pin);
    return g;
  };

  // --- HIPS ---
  const hips = makeBone('hips', scaleWrap, 0, 0.92, 0);
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.2)), pantsMat);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  hips.add(pelvis);

  // Dress skirt variant
  if (appearance.outfitStyle === 'dress') {
    const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.31, 0.36, seg)), shirtMat);
    skirt.position.y = -0.14;
    skirt.castShadow = true;
    hips.add(skirt);
  }

  // --- SPINE / CHEST / TORSO ---
  const spine = makeBone('spine', hips, 0, 0.1, 0);
  const lowerTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.15, 0.22, seg)), shirtMat);
  lowerTorso.position.y = 0.11;
  lowerTorso.castShadow = true;
  spine.add(lowerTorso);

  const chest = makeBone('chest', spine, 0, 0.22, 0);
  const upperTorso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.29, 0.21)), shirtMat);
  upperTorso.position.y = 0.14;
  upperTorso.castShadow = true;
  upperTorso.receiveShadow = true;
  chest.add(upperTorso);

  // Outfit accent details
  if (appearance.outfitStyle === 'jacket') {
    const lapelL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.03)), accentClothMat);
    lapelL.position.set(-0.08, 0.14, 0.11);
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.08;
    const innerShirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.27, 0.02)), shoeMat);
    innerShirt.position.set(0, 0.14, 0.105);
    chest.add(lapelL, lapelR, innerShirt);
  } else if (appearance.outfitStyle === 'hoodie') {
    const hood = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.045, 8, 16)), accentClothMat);
    hood.rotation.x = Math.PI / 2 - 0.3;
    hood.position.set(0, 0.28, -0.05);
    const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.03)), accentClothMat);
    pocket.position.set(0, 0.02, 0.11);
    chest.add(hood, pocket);
  } else if (appearance.outfitStyle === 'suit') {
    const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.025)), trackMat(new THREE.MeshStandardMaterial({ color: '#b53c32', roughness: 0.45 })));
    tie.position.set(0, 0.14, 0.115);
    chest.add(tie);
  }

  // Optional backpack accessory
  if (appearance.accessory === 'backpack') {
    const bag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.32, 0.14)), accentClothMat);
    bag.position.set(0, 0.12, -0.17);
    bag.castShadow = true;
    chest.add(bag);
  }

  // --- NECK & HEAD ---
  const neck = makeBone('neck', chest, 0, 0.29, 0);
  const neckMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.072, 0.1, seg)), skinMat);
  neckMesh.position.y = 0.045;
  neck.add(neckMesh);

  const head = makeBone('head', neck, 0, 0.09, 0);
  const headScaleGroup = new THREE.Group();
  headScaleGroup.scale.setScalar(appearance.headScale);
  head.add(headScaleGroup);

  const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.185, seg, seg)), skinMat);
  cranium.scale.set(0.95, 1.08, 0.96);
  cranium.position.y = 0.185;
  cranium.castShadow = true;
  headScaleGroup.add(cranium);

  // Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.175, 0.18, 0);
  const earR = earL.clone();
  earR.position.x = 0.175;
  headScaleGroup.add(earL, earR);

  // Nose
  const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 10)), skinMat);
  nose.scale.set(0.85, 1.1, 1.2);
  nose.position.set(0, 0.17, 0.178);
  headScaleGroup.add(nose);

  // --- FACIAL RIG (EYES, LIDS, BROWS, CHEEKS, MOUTH) ---
  const makeEye = (side: -1 | 1) => {
    const group = new THREE.Group();
    group.position.set(side * 0.066, 0.205, 0.146);
    const sclera = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 12, 12)), eyeWhiteMat);
    const iris = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 10, 10)), irisMat);
    iris.position.z = 0.022;
    const pupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.012, 8, 8)), pupilMat);
    pupil.position.z = 0.036;
    const glint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.006, 6, 6)), eyeWhiteMat);
    glint.position.set(0.008, 0.009, 0.042);
    group.add(sclera, iris, pupil, glint);
    headScaleGroup.add(group);

    const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.076, 0.04, 0.02)), skinMat);
    lid.position.set(side * 0.066, 0.244, 0.165);
    lid.scale.y = 0.04;
    lid.visible = false;
    headScaleGroup.add(lid);
    return { group, lid };
  };

  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  const browGeo = trackGeo(new THREE.BoxGeometry(0.066, 0.014, 0.022));
  const browLeft = new THREE.Mesh(browGeo, hairMat);
  browLeft.position.set(-0.068, 0.268, 0.168);
  const browRight = new THREE.Mesh(browGeo, hairMat);
  browRight.position.set(0.068, 0.268, 0.168);
  headScaleGroup.add(browLeft, browRight);

  const cheekGeo = trackGeo(new THREE.CircleGeometry(0.034, 12));
  const cheekLeft = new THREE.Mesh(cheekGeo, cheekMat);
  cheekLeft.position.set(-0.1, 0.145, 0.158);
  cheekLeft.rotation.y = -0.35;
  const cheekRight = new THREE.Mesh(cheekGeo, cheekMat);
  cheekRight.position.set(0.1, 0.145, 0.158);
  cheekRight.rotation.y = 0.35;
  headScaleGroup.add(cheekLeft, cheekRight);

  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.112, 0.168);
  const mouthInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.022, 0.012)), mouthDarkMat);
  const lipUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.078, 0.011, 0.018)), lipMat);
  lipUpper.position.y = 0.012;
  const lipLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.074, 0.011, 0.018)), lipMat);
  lipLower.position.y = -0.012;
  mouthGroup.add(mouthInner, lipUpper, lipLower);
  headScaleGroup.add(mouthGroup);

  // --- HAIRSTYLES ---
  if (appearance.hairStyle !== 'bald') {
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.194, seg, seg, 0, Math.PI * 2, 0, Math.PI * 0.44)),
      hairMat
    );
    cap.position.set(0, 0.215, -0.012);
    cap.scale.set(0.98, 1.04, 1.0);
    cap.castShadow = true;
    headScaleGroup.add(cap);

    if (appearance.hairStyle === 'ponytail') {
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.24, 10)), hairMat);
      tail.position.set(0, 0.21, -0.2);
      tail.rotation.x = -0.75;
      headScaleGroup.add(tail);
    } else if (appearance.hairStyle === 'bun') {
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 12, 12)), hairMat);
      bun.position.set(0, 0.34, -0.14);
      headScaleGroup.add(bun);
    } else if (appearance.hairStyle === 'spiky') {
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.13, 6)), hairMat);
        spike.position.set((i - 2) * 0.055, 0.38, 0.02 - Math.abs(i - 2) * 0.025);
        spike.rotation.z = -(i - 2) * 0.2;
        spike.rotation.x = 0.25;
        headScaleGroup.add(spike);
      }
    } else if (appearance.hairStyle === 'bob') {
      const bobL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.22, 0.2)), hairMat);
      bobL.position.set(-0.16, 0.17, -0.02);
      const bobR = bobL.clone();
      bobR.position.x = 0.16;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.08)), hairMat);
      back.position.set(0, 0.17, -0.15);
      headScaleGroup.add(bobL, bobR, back);
    } else if (appearance.hairStyle === 'afro') {
      const afro = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.245, seg, seg)), hairMat);
      afro.position.set(0, 0.25, -0.03);
      headScaleGroup.add(afro);
    } else if (appearance.hairStyle === 'cap') {
      const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.025, 0.18)), accentClothMat);
      brim.position.set(0, 0.31, 0.15);
      brim.rotation.x = 0.1;
      headScaleGroup.add(brim);
    }
  }

  // --- ACCESSORIES ---
  if (appearance.accessory === 'glasses') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.008, 6, 16));
    const gL = new THREE.Mesh(rimGeo, metalMat);
    gL.position.set(-0.07, 0.21, 0.182);
    const gR = new THREE.Mesh(rimGeo, metalMat);
    gR.position.set(0.07, 0.21, 0.182);
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.01, 0.01)), metalMat);
    bridge.position.set(0, 0.21, 0.182);
    headScaleGroup.add(gL, gR, bridge);
  } else if (appearance.accessory === 'headphones') {
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.205, 0.016, 8, 24, Math.PI)), metalMat);
    band.position.y = 0.21;
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12));
    const cupL = new THREE.Mesh(cupGeo, accentClothMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.205, 0.19, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.205;
    headScaleGroup.add(band, cupL, cupR);
  } else if (appearance.accessory === 'hat') {
    const hatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 20)), accentClothMat);
    hatBrim.position.y = 0.33;
    const hatTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 16)), accentClothMat);
    hatTop.position.y = 0.41;
    headScaleGroup.add(hatBrim, hatTop);
  }

  // --- ARMS ---
  const makeArm = (side: -1 | 1) => {
    const sName: BoneName = side < 0 ? 'leftShoulder' : 'rightShoulder';
    const eName: BoneName = side < 0 ? 'leftElbow' : 'rightElbow';
    const hName: BoneName = side < 0 ? 'leftHand' : 'rightHand';
    const fName: BoneName = side < 0 ? 'leftFingers' : 'rightFingers';

    const shoulder = makeBone(sName, chest, side * 0.23, 0.23, 0);
    const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.046, 0.3, seg)), shirtMat);
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = makeBone(eName, shoulder, 0, -0.3, 0);
    const foreArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.038, 0.27, seg)), skinMat);
    foreArm.position.y = -0.135;
    foreArm.castShadow = true;
    elbow.add(foreArm);

    const hand = makeBone(hName, elbow, 0, -0.27, 0);
    const palm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.078, 0.036)), skinMat);
    palm.position.y = -0.04;
    hand.add(palm);

    const fingers = makeBone(fName, hand, 0, -0.08, 0);
    const fGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.052, 0.02));
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(fGeo, skinMat);
      f.position.set(-0.024 + i * 0.016, -0.025, 0);
      fingers.add(f);
    }
  };
  makeArm(-1);
  makeArm(1);

  // --- LEGS ---
  const makeLeg = (side: -1 | 1) => {
    const hipName: BoneName = side < 0 ? 'leftHip' : 'rightHip';
    const kneeName: BoneName = side < 0 ? 'leftKnee' : 'rightKnee';
    const footName: BoneName = side < 0 ? 'leftFoot' : 'rightFoot';

    const hip = makeBone(hipName, hips, side * 0.1, -0.06, 0);
    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.062, 0.41, seg)), pantsMat);
    thigh.position.y = -0.205;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = makeBone(kneeName, hip, 0, -0.41, 0);
    const shin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.048, 0.39, seg)), pantsMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    const foot = makeBone(footName, knee, 0, -0.4, 0);
    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.21)), shoeMat);
    shoe.position.set(0, -0.01, 0.05);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.114, 0.024, 0.216)), soleMat);
    sole.position.set(0, -0.045, 0.05);
    foot.add(shoe, sole);
  };
  makeLeg(-1);
  makeLeg(1);

  // Attach user-data recursively for raycast picking
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData = { pickType: 'character', targetId: state.id };
    }
  });

  return {
    id: state.id,
    root,
    rigOverlay,
    selectionRing,
    bones,
    faceRefs: {
      browLeft,
      browRight,
      eyeLeft: leftEye.group,
      eyeRight: rightEye.group,
      lidLeft: leftEye.lid,
      lidRight: rightEye.lid,
      mouthGroup,
      mouthInner,
      lipUpper,
      lipLower,
      cheekLeft,
      cheekRight,
    },
    appearanceKey: getAppearanceKey(state),
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function applyPoseAndFaceToRig(
  rig: CharacterRigHandle,
  pose: SkeletonPose,
  hipYOffset: number,
  face: FacialControls,
  showRig: boolean
) {
  (Object.keys(rig.bones) as BoneName[]).forEach((name) => {
    const b = rig.bones[name];
    if (!b) return;
    const rot = pose[name] ?? { x: 0, y: 0, z: 0 };
    b.rotation.set(rot.x, rot.y, rot.z);
    b.traverse((c) => {
      if (c.type === 'Mesh' && (c as THREE.Mesh).renderOrder === 20) {
        c.visible = showRig;
      }
    });
  });

  if (rig.bones.hips) {
    rig.bones.hips.position.y = 0.92 + hipYOffset;
  }

  // Facial animation updates
  const fr = rig.faceRefs;
  fr.browLeft.position.y = 0.268 + face.browLeft * 0.022;
  fr.browLeft.rotation.z = face.browLeft * -0.24;
  fr.browRight.position.y = 0.268 + face.browRight * 0.022;
  fr.browRight.rotation.z = face.browRight * 0.24;

  const lookX = face.eyeX * 0.012 + face.pupilDir * 0.006;
  const lookY = face.eyeY * 0.01;
  fr.eyeLeft.rotation.set(-lookY * 8, lookX * 14, 0);
  fr.eyeRight.rotation.set(-lookY * 8, lookX * 14, 0);

  const lidClose = Math.max(face.blink, Math.max(0, face.eyelid) * 0.85);
  fr.lidLeft.visible = lidClose > 0.12;
  fr.lidRight.visible = lidClose > 0.12;
  const lidScale = 0.2 + lidClose * 1.65;
  fr.lidLeft.scale.y = lidScale;
  fr.lidLeft.position.y = 0.238 - lidClose * 0.03;
  fr.lidRight.scale.y = lidScale;
  fr.lidRight.position.y = 0.238 - lidClose * 0.03;

  const width = 1 + face.mouthWidth * 0.42 + face.smile * 0.25 - face.frown * 0.15;
  const open = 0.18 + face.jawOpen * 2.1;
  fr.mouthInner.scale.set(Math.max(0.45, width), Math.max(0.15, open), 1);
  fr.lipUpper.scale.set(Math.max(0.5, width), 1, 1);
  fr.lipLower.scale.set(Math.max(0.5, width), 1, 1);
  fr.lipUpper.position.y = 0.012 + face.jawOpen * 0.016 + face.upperLip * 0.014;
  fr.lipLower.position.y = -0.012 - face.jawOpen * 0.026 + face.lowerLip * 0.012;
  fr.mouthGroup.rotation.z = 0;
  fr.mouthGroup.position.y = 0.115 + face.smile * 0.008 - face.frown * 0.01;

  (fr.cheekLeft.material as THREE.MeshStandardMaterial).opacity = 0.08 + face.cheek * 0.55;
}
