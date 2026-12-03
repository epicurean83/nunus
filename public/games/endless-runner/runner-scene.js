// Three.js r187, bundled locally for Firebase Hosting and offline previews.
import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group,
  HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PerspectiveCamera, Scene, WebGLRenderer,
} from './vendor/three-r187.js';

const sky = '#90cbdf';
const chunkLength = 8;
const chunkCount = 24;
const box = new BoxGeometry(1, 1, 1);

function material(color, options = {}) {
  return new MeshStandardMaterial({ color, roughness: .83, ...options });
}

function block(parent, surface, x, y, z, width, height, depth) {
  const part = new Mesh(box, surface);
  part.position.set(x, y, z);
  part.scale.set(width, height, depth);
  parent.add(part);
  return part;
}

function runner(scene) {
  const body = new Group();
  scene.add(body);
  const jacket = material('#23b8b2');
  const trim = material('#d4ffdb');
  const pants = material('#344366');
  const boots = material('#283546');
  const skin = material('#ffc285');
  const cap = material('#ef763c');
  const pack = material('#872f2c');
  const flap = material('#cf6251');
  block(body, jacket, 0, .92, 0, .80, .65, .49);
  block(body, trim, 0, 1.20, -.26, .76, .12, .035);
  block(body, skin, 0, 1.51, 0, .60, .55, .60);
  block(body, cap, 0, 1.79, -.03, .69, .17, .65);
  block(body, cap, 0, 1.71, .29, .69, .055, .25);
  block(body, pack, 0, .92, -.34, .50, .47, .25);
  block(body, flap, 0, 1.06, -.48, .45, .19, .065);
  block(body, trim, 0, .84, -.49, .075, .09, .04);

  const limbs = [-1, 1].map(side => {
    const leg = new Group();
    leg.position.set(side * .22, .59, 0);
    block(leg, pants, 0, -.255, 0, .33, .50, .34);
    block(leg, boots, 0, -.54, .065, .36, .13, .47);
    const arm = new Group();
    arm.position.set(side * .51, 1.15, 0);
    block(arm, jacket, 0, -.18, 0, .22, .39, .25);
    block(arm, skin, 0, -.41, 0, .20, .15, .23);
    body.add(leg, arm);
    return { leg, arm };
  });

  const shadow = new Mesh(new CircleGeometry(.73, 16), new MeshBasicMaterial({
    color: '#38443c', transparent: true, opacity: .24, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = .63;
  shadow.position.y = .021;
  scene.add(shadow);

  return ({ distance, playerX, jump }) => {
    body.position.set(-playerX, jump, 0);
    body.rotation.z = Math.sin(distance * 1.7) * .035;
    shadow.position.x = body.position.x;
    shadow.material.opacity = .24 / (1 + jump);
    for (const [i, { leg, arm }] of limbs.entries()) {
      const stride = Math.sin(distance * 2.05 + i * Math.PI) * (jump > 0 ? .20 : .74);
      leg.rotation.x = stride;
      arm.rotation.x = -.78 * stride;
    }
  };
}

function makeTrack(scene, hash) {
  const tile = new Object3D();
  const color = new Color();
  const batch = new InstancedMesh(box, material('#ffffff'), chunkCount * 32);
  batch.frustumCulled = false;
  scene.add(batch);
  let currentChunk;
  let count = 0;

  function place(x, y, z, w, h, depth, tint) {
    tile.position.set(x, y, z);
    tile.scale.set(w, h, depth);
    tile.updateMatrix();
    batch.setMatrixAt(count, tile.matrix);
    batch.setColorAt(count++, color.set(tint));
  }

  return distance => {
    const chunk = Math.floor(distance / chunkLength);
    if (chunk !== currentChunk) {
      count = 0;
      for (let offset = -2; offset < chunkCount - 2; offset++) {
        const i = chunk + offset;
        const z = offset * chunkLength + chunkLength / 2;
        const alternating = i % 2 === 0;
        place(0, -.41, z, 116, .66, chunkLength, alternating ? '#50845f' : '#578b62');
        place(0, -.16, z, 7.3, .32, chunkLength, alternating ? '#d1a477' : '#cb9d70');
        for (const edge of [-3.55, 3.55]) place(edge, .012, z, .13, .036, chunkLength, '#f0cb98');
        for (const line of [-1.075, 1.075]) place(line, .014, z, .055, .034, 2.7, '#f4d4a6');
        for (const side of [-1, 1]) {
          const x = side * (5.7 + hash(i * 55 + side) * 6.8);
          const treeHeight = 2.1 + hash(i * 11 + side) * 1.3;
          place(x, treeHeight * .44, z, .45, treeHeight * .88, .44, '#805942');
          place(x, treeHeight * .84, z, 2.13, 1.04, 2.1, '#2e785a');
          place(x + .19, treeHeight + .41, z + .20, 1.57, 1.02, 1.62, alternating ? '#5b9b61' : '#4f9263');
          place(x, treeHeight + .98, z + .29, 1.01, .55, 1.03, '#77aa62');
          const hillX = side * (18 + hash(i * 45 + side) * 18);
          const hillHeight = 1.2 + hash(i * 91 + side) * 3;
          place(hillX, hillHeight / 2, z + 1, 8.6, hillHeight, 9.9, '#4d795c');
          place(hillX, hillHeight + .45, z + 1, 6, .90, 7, '#6d9f65');
          const rock = side * (4.5 + hash(i * 74 + side) * 3);
          place(rock, .12, z + 2.3, .61, .31, .53, '#9ba18a');
          place(rock + side * .37, .29, z + 2.32, .28, .51, .34, '#7e9586');
        }
        if (i % 3 === 0) {
          const x = 33 * (hash(i * 97) - .5);
          const y = 13 + hash(i * 54) * 8;
          place(x, y, z + 30, 7, .68, 2.3, '#cce7e7');
          place(x + 2, y + .5, z + 30, 4.9, .78, 1.8, '#e5eeee');
        }
      }
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
      currentChunk = chunk;
    }
    batch.position.z = chunk * chunkLength - distance;
  };
}

function makePickups(scene) {
  const stone = material('#9e4b36');
  const stripe = material('#ffbe65');
  const dark = material('#483b3a');
  const gold = material('#ffc743', { metalness: .25, emissive: '#ab5206', emissiveIntensity: .35 });
  const inset = material('#fff38c', { emissive: '#eba530', emissiveIntensity: .39 });
  const rimGeometry = new CylinderGeometry(.34, .34, .13, 12).rotateX(Math.PI / 2);
  const insetGeometry = new CylinderGeometry(.235, .235, .151, 12).rotateX(Math.PI / 2);
  const pools = { block: [], coin: [] };

  function newPickup(kind) {
    const group = new Group();
    scene.add(group);
    if (kind === 'block') {
      block(group, stone, 0, .42, 0, 1.39, .84, 1.24);
      block(group, dark, 0, .07, 0, 1.48, .14, 1.33);
      block(group, stripe, 0, .87, 0, 1.48, .16, 1.36);
      for (const x of [-.43, 0, .43]) {
        const brace = block(group, stripe, x, .46, -.632, .14, .54, .033);
        brace.rotation.z = -.35;
      }
    } else {
      group.add(new Mesh(rimGeometry, gold), new Mesh(insetGeometry, inset));
      block(group, gold, 0, 0, -.085, .076, .24, .03);
    }
    return group;
  }

  return (items, distance) => {
    const used = { block: 0, coin: 0 };
    for (const { kind, x, z } of items) {
      const index = used[kind]++;
      const pool = pools[kind];
      const mesh = pool[index] ?? (pool[index] = newPickup(kind));
      mesh.visible = true;
      const coin = kind === 'coin';
      mesh.position.set(-x, coin ? .86 + .13 * Math.sin(distance + z) : 0, z - distance);
      if (coin) mesh.rotation.y = distance * .60 + z * .14;
    }
    for (const kind of Object.keys(pools)) {
      const pool = pools[kind];
      for (let i = used[kind]; i < pool.length; i++) pool[i].visible = false;
    }
  };
}

export function createRunnerScene(canvas, ctx, hash, fallback, redraw) {
  const source = document.createElement('canvas');
  const gl = source.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'default' });
  if (!gl) return fallback;
  const renderer = new WebGLRenderer({ canvas: source, context: gl });
  const scene = new Scene();
  scene.background = new Color(sky);
  scene.fog = new Fog(sky, 25, 94);
  const camera = new PerspectiveCamera(58, 1, .1, 131);
  const daylight = new DirectionalLight('#fff2cf', 2.05);
  daylight.position.set(-9, 16, -8);
  scene.add(daylight, new HemisphereLight('#d4f2ff', '#798169', 1.7));

  const animateRunner = runner(scene);
  const moveTrack = makeTrack(scene, hash);
  const movePickups = makePickups(scene);
  let lost = false;
  let viewWidth, viewHeight;

  function resize(width, height) {
    viewWidth = width || 1;
    viewHeight = height || 1;
    if (lost) {
      fallback.resize(viewWidth, viewHeight);
      return;
    }
    camera.aspect = viewWidth / viewHeight;
    camera.fov = Math.max(55, 2 * Math.atan(.36 / camera.aspect) * 180 / Math.PI);
    camera.updateProjectionMatrix();
    // Cap the GPU and the composited canvas to keep the per-frame copy affordable on phones.
    const scale = Math.min(window.devicePixelRatio || 1, 1.55, Math.sqrt(950000 / (viewWidth * viewHeight)));
    canvas.width = Math.max(1, Math.round(viewWidth * scale));
    canvas.height = Math.max(1, Math.round(viewHeight * scale));
    renderer.setSize(canvas.width, canvas.height, false);
  }

  source.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    resize(viewWidth, viewHeight);
    canvas.dataset.renderer = 'canvas';
    redraw();
  });
  source.addEventListener('webglcontextrestored', () => {
    lost = false;
    resize(viewWidth, viewHeight);
    canvas.dataset.renderer = 'three';
    redraw();
  });
  canvas.dataset.renderer = 'three';

  function draw(state) {
    if (lost) {
      fallback.draw(state);
      return;
    }
    const { distance, playerX, objects } = state;
    camera.position.set(-playerX * .61, 4.1, -8.7);
    camera.lookAt(-playerX * .45, 1.25, 5.9);
    animateRunner(state);
    moveTrack(distance);
    movePickups(objects, distance);
    renderer.render(scene, camera);
    ctx.drawImage(source, 0, 0);
  }

  return { resize, draw };
}
