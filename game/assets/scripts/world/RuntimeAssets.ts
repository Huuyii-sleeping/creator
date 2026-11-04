import {
  BoxCollider,
  Color,
  Material,
  Mesh,
  MeshRenderer,
  Node,
  primitives,
  SphereCollider,
  utils,
  Vec3,
} from "cc";

let boxMesh: Mesh | null = null;
let sphereMesh: Mesh | null = null;
let cylinderMesh: Mesh | null = null;
let torusMesh: Mesh | null = null;
let standardMaterialTemplate: Material | null = null;

export interface RuntimeMaterialOptions {
  name: string;
  color: Color;
  metallic?: number;
  roughness?: number;
  transparent?: boolean;
}

export interface RuntimeBoxOptions {
  name: string;
  parent: Node;
  position: Vec3;
  size: Vec3;
  material: Material;
  collider?: boolean;
  rotationYDeg?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface RuntimeCylinderOptions {
  name: string;
  parent: Node;
  position: Vec3;
  diameter: number;
  height: number;
  material: Material;
  rotation?: Vec3;
}

export function setRuntimeStandardMaterial(template: Material): void {
  standardMaterialTemplate = template;
}

export function createRuntimeMaterial(
  options: RuntimeMaterialOptions,
): Material {
  const material = new Material();
  material.name = options.name;
  if (standardMaterialTemplate?.validate()) {
    material.copy(standardMaterialTemplate, {
      technique: options.transparent ? 1 : 0,
    });
    material.setProperty("mainColor", options.color);
    material.setProperty("metallic", options.metallic ?? 0);
    material.setProperty("roughness", options.roughness ?? 0.8);
  } else {
    material.initialize({
      effectName: "builtin-unlit",
      defines: {
        USE_COLOR: true,
      },
      technique: options.transparent ? 1 : 0,
    });
    material.setProperty("mainColor", options.color);
  }
  return material;
}

export function getRuntimeBoxMesh(): Mesh {
  boxMesh ??= utils.createMesh(primitives.box());
  return boxMesh;
}

export function getRuntimeSphereMesh(): Mesh {
  sphereMesh ??= utils.createMesh(primitives.sphere(1));
  return sphereMesh;
}

export function getRuntimeCylinderMesh(): Mesh {
  cylinderMesh ??= utils.createMesh(
    primitives.cylinder(0.5, 0.5, 1, { radialSegments: 16 }),
  );
  return cylinderMesh;
}

export function getRuntimeTorusMesh(): Mesh {
  torusMesh ??= utils.createMesh(
    primitives.torus(0.5, 0.055, {
      radialSegments: 32,
      tubularSegments: 8,
    }),
  );
  return torusMesh;
}

export function createRuntimeBox(options: RuntimeBoxOptions): Node {
  const node = new Node(options.name);
  options.parent.addChild(node);
  node.setPosition(options.position);
  node.setScale(options.size);
  if (options.rotationYDeg) {
    node.setRotationFromEuler(0, options.rotationYDeg, 0);
  }

  const renderer = node.addComponent(MeshRenderer);
  renderer.mesh = getRuntimeBoxMesh();
  renderer.material = options.material;
  renderer.shadowCastingMode =
    options.castShadow === false
      ? MeshRenderer.ShadowCastingMode.OFF
      : MeshRenderer.ShadowCastingMode.ON;
  renderer.receiveShadow =
    options.receiveShadow === false
      ? MeshRenderer.ShadowReceivingMode.OFF
      : MeshRenderer.ShadowReceivingMode.ON;

  if (options.collider) {
    const collider = node.addComponent(BoxCollider);
    collider.size = new Vec3(1, 1, 1);
  }
  return node;
}

export function createRuntimeSphere(
  name: string,
  parent: Node,
  position: Vec3,
  radius: number,
  material: Material,
  collider = false,
  castShadow = true,
): Node {
  const node = new Node(name);
  parent.addChild(node);
  node.setPosition(position);
  node.setScale(radius, radius, radius);

  const renderer = node.addComponent(MeshRenderer);
  renderer.mesh = getRuntimeSphereMesh();
  renderer.material = material;
  renderer.shadowCastingMode = castShadow
    ? MeshRenderer.ShadowCastingMode.ON
    : MeshRenderer.ShadowCastingMode.OFF;
  renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.ON;

  if (collider) {
    const sphereCollider = node.addComponent(SphereCollider);
    sphereCollider.radius = 1;
  }
  return node;
}

export function createRuntimeCylinder(options: RuntimeCylinderOptions): Node {
  const node = new Node(options.name);
  options.parent.addChild(node);
  node.setPosition(options.position);
  node.setScale(options.diameter, options.height, options.diameter);
  if (options.rotation) {
    node.setRotationFromEuler(options.rotation);
  }

  const renderer = node.addComponent(MeshRenderer);
  renderer.mesh = getRuntimeCylinderMesh();
  renderer.material = options.material;
  renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.ON;
  renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.ON;
  return node;
}

export function createRuntimeTorus(
  name: string,
  parent: Node,
  position: Vec3,
  diameter: number,
  material: Material,
  tubeDiameterM?: number,
): Node {
  const node = new Node(name);
  parent.addChild(node);
  node.setPosition(position);
  const scale = tubeDiameterM === undefined ? diameter : 1;
  node.setScale(scale, scale, scale);

  const renderer = node.addComponent(MeshRenderer);
  renderer.mesh = tubeDiameterM === undefined
    ? getRuntimeTorusMesh()
    : utils.createMesh(primitives.torus(diameter / 2, tubeDiameterM / 2, {
        radialSegments: 32,
        tubularSegments: 8,
      }));
  renderer.material = material;
  renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.ON;
  renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.ON;
  return node;
}

export function createRuntimeBoxCollider(
  name: string,
  parent: Node,
  position: Vec3,
  size: Vec3,
): Node {
  const node = new Node(name);
  parent.addChild(node);
  node.setPosition(position);
  node.setScale(size);
  const collider = node.addComponent(BoxCollider);
  collider.size = Vec3.ONE;
  return node;
}
