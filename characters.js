import * as THREE from 'three';

const COAT_COLORS = [0xe85d3f, 0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0xdb2777, 0x0d9488];
const HAT_COLORS = [0xdc2626, 0xf59e0b, 0x1e3a8a, 0xfdf2f8, 0x065f46];
const BAG_COLORS = [0xfef08a, 0xfda4af, 0x93c5fd, 0xffedd5];

export const VISITOR_NAMES = [
  '小安',
  'Mina',
  '阿凱',
  '柔伊',
  '柏宇',
  '晴晴',
  'Leo',
  '品妍',
  '大宇',
  '心彤',
  '阿傑',
  '可樂',
];

export function createChibiVisitor(index = 0) {
  const root = new THREE.Group();
  const coatCol = COAT_COLORS[index % COAT_COLORS.length];
  const hatCol = HAT_COLORS[(index * 2) % HAT_COLORS.length];
  const bagCol = BAG_COLORS[(index * 3) % BAG_COLORS.length];

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbc2, roughness: 0.55 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coatCol, roughness: 0.6 });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatCol, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.45 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  // Soft blob shadow on ground
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Body pivot for walk bounce
  const rig = new THREE.Group();
  root.add(rig);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.07, 4, 6), darkMat);
  leftLeg.position.set(-0.05, 0.08, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.05;
  rig.add(leftLeg, rightLeg);

  // Winter coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 0.19, 10), coatMat);
  torso.position.y = 0.21;
  rig.add(torso);

  // Cozy winter scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.025, 6, 12), whiteMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.305;
  rig.add(scarf);

  // Oversized 2-head-tall chibi head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), skinMat);
  head.position.y = 0.43;
  rig.add(head);

  // Eyes + rosy winter blush cheeks
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), darkMat);
    eye.position.set(sx * 0.05, 0.44, 0.132);
    rig.add(eye);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), cheekMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(sx * 0.088, 0.405, 0.118);
    rig.add(cheek);
  }

  // Knit winter beanie + white pom-pom
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hatMat
  );
  beanie.position.y = 0.455;
  rig.add(beanie);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), whiteMat);
  pom.position.y = 0.61;
  rig.add(pom);

  // Arms + carried Snoopy holiday gift bag!
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.11, 0.26, 0);
  const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.09, 4, 6), coatMat);
  lMesh.position.y = -0.04;
  leftArm.add(lMesh);
  rig.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.11, 0.26, 0);
  const rMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.09, 4, 6), coatMat);
  rMesh.position.y = -0.04;
  rightArm.add(rMesh);

  // Gift bag or holiday box carried in right hand
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.095, 0.05),
    new THREE.MeshStandardMaterial({ color: bagCol, roughness: 0.45 })
  );
  bag.position.set(0.03, -0.11, 0.02);
  rightArm.add(bag);
  rig.add(rightArm);

  return {
    root,
    rig,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    name: VISITOR_NAMES[index % VISITOR_NAMES.length],
  };
}

export function animateChibiWalk(chibi, phase) {
  const swing = Math.sin(phase) * 0.55;
  chibi.leftLeg.rotation.x = swing;
  chibi.rightLeg.rotation.x = -swing;
  chibi.leftArm.rotation.x = -swing * 0.7;
  chibi.rightArm.rotation.x = swing * 0.45;
  chibi.rig.position.y = Math.abs(Math.sin(phase)) * 0.045;
}
