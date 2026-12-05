import { levels } from './maze.js';
import { isCollected } from './adventure.js';

const near = .045;
const far = 37;
const jerseys = ['#ef5c61', '#e94949', '#82dfba', '#cfdbed'];
const fogColor = [1, .77, .54];

const wallColors = [
  ['#a86b49', '#965734', '#975d3c', '#b5794f'],
  ['#a06347', '#8d4e39', '#98543c', '#ac6745'],
  ['#ae7854', '#a56b4d', '#9b6445', '#bb875c'],
];

function color(hex, shade = 1) {
  const packed = parseInt(hex.slice(1), 16);
  return [packed >> 16, (packed >> 8) & 255, packed & 255].map(value => value / 255 * shade);
}

function mesh(transform) {
  const data = [];
  function face(corners, hex, texture = 0, shade = 1) {
    const rgb = color(hex, shade);
    for (const index of [0, 1, 2, 0, 2, 3]) data.push(...(transform ? transform(corners[index]) : corners[index]), ...rgb, texture);
  }
  function block(x, y, z, w, h, d, hex, grain = 0) {
    const a = x + w;
    const b = y + h;
    const c = z + d;
    face([[x,b,z], [a,b,z], [a,b,c], [x,b,c]], hex, grain, 1.11);
    face([[x,y,z], [x,y,c], [a,y,c], [a,y,z]], hex, grain, .65);
    face([[x,y,z], [a,y,z], [a,b,z], [x,b,z]], hex, grain, .86);
    face([[x,y,c], [a,y,c], [a,b,c], [x,b,c]], hex, grain, .95);
    face([[x,y,z], [x,y,c], [x,b,c], [x,b,z]], hex, grain, .78);
    face([[a,y,z], [a,y,c], [a,b,c], [a,b,z]], hex, grain, .9);
  }
  function spike(x, y, z, width, height, hex) {
    const r = width / 2;
    const corners = [[x-r,y,z-r], [x+r,y,z-r], [x+r,y,z+r], [x-r,y,z+r]];
    const tip = [x, y + height, z];
    for (let i = 0; i < 4; i++) {
      const rgb = color(hex, [.80, 1, .87, .70][i]);
      for (const p of [corners[i], corners[(i+1)%4], tip]) data.push(...p, ...rgb, 0);
    }
  }
  return { data, block, spike };
}

const floorMeshes = levels.map((map, floor) => {
  const geometry = mesh();
  const { block, spike } = geometry;

  function orient(x, z, opened, draw) {
    const acrossZ = opened[0] || opened[1];
    return draw((u, y, v, w, h, d, hex, texture) => {
      if (acrossZ) block(x+v, y, z+u, d, h, w, hex, texture);
      else block(x+u, y, z+v, w, h, d, hex, texture);
    }, acrossZ);
  }

  for (const [z, row] of map.entries()) {
    for (const [x, tile] of [...row].entries()) {
      const variation = (13*x + 17*z + x*z) % 4;
      if (tile === '#') {
        const palette = wallColors[floor];
        for (let story = 0; story < 3; story++) {
          const shade = palette[(variation + story*3) % 4];
          block(x, story*.9, z, 1, .9, 1, shade, 1);
        }
        block(x+.035, 2.7, z+.035, .93, .10, .93, '#c89a68', 1);
        continue;
      }

      if (tile === '^' || tile === 'O') {
        if (tile === '^') block(x, -.12, z, 1, .115, 1, '#612e35', 1);
        for (const side of [0,.91]) {
          const trim = tile === '^' ? '#ffbc61' : '#b77bdf';
          block(x+side, 0, z, .09, .018, 1, trim, 2);
          block(x, .002, z+side, 1, .018, .09, trim, 2);
        }
        if (tile === '^') {
          for (const oz of [.19,.5,.81]) for (const ox of [.19,.5,.81]) {
            spike(x+ox, -.04, z+oz, .24, .36, '#ffe5d5');
          }
        } else {
          block(x+.09, -.76, z+.09, .82, .07, .82, '#251726', 1);
          const holeColor = '#513141';
          block(x+.09, -.75, z+.09, .065, .75, .82, holeColor, 1);
          block(x+.845, -.75, z+.09, .065, .75, .82, holeColor, 1);
          block(x+.15, -.75, z+.09, .70, .75, .065, holeColor, 1);
          block(x+.15, -.75, z+.845, .70, .75, .065, holeColor, 1);
        }
      } else {
        const ground = ['#daae77','#d7a46c','#d8a66f','#e2b681'][variation];
        block(x, -.21, z, 1, .21, 1, ground, 2);
      }

      const opened = [
        map[z]?.[x-1] !== '#', map[z]?.[x+1] !== '#',
        map[z-1]?.[x] !== '#', map[z+1]?.[x] !== '#',
      ];
      if (tile === 'S') {
        block(x+.08, .002, z+.08, .84, .014, .84, '#b48454', 2);
        block(x+.19, .016, z+.19, .62, .014, .62, '#efc98c', 2);
      } else if (tile === 'B') {
        orient(x, z, opened, cube => {
          for (const post of [.07,.89]) cube(post, 0, .10, .08, .62, .80, '#784530', 1);
          for (const step of [.03,.29]) cube(.07, step, .08, .86, .25, .84, '#ab663b', 1);
          cube(.025, .54, .06, .95, .08, .88, '#e0a165', 2);
          for (const edge of [.02,.91]) cube(edge, .003, .012, .07, .018, .97, '#ed963e', 2);
        });
      } else if (tile === 'I') {
        orient(x, z, opened, (cube, acrossZ) => {
          for (const post of [.035,.855]) cube(post, 0, .07, .11, 1.26, .86, '#63adc7', 2);
          for (const eave of [.025, .73]) cube(eave, 1.20, .055, .245, .34, .89, '#a7e1ed', 2);
          for (const side of [.19, .81]) for (const depth of [.28, .68]) {
            spike(x + (acrossZ ? depth : side), 1.24, z + (acrossZ ? side : depth), .20, -.34, '#d9fcff');
          }
          for (const edge of [.025,.905]) cube(edge, .003, .02, .07, .016, .96, '#6bd3e7', 2);
        });
      } else if (tile === 'U') {
        orient(x, z, opened, (cube, alongX) => {
          const reverse = alongX ? opened[1] && !opened[0] : opened[3] && !opened[2];
          for (let i = 0; i < 5; i++) {
            const depth = reverse ? .80-i*.18 : .08+i*.18;
            cube(.09, 0, depth, .82, .11+i*.18, .18, i%2 ? '#efbd66' : '#e4a657', 1);
          }
          for (const rail of [.025,.895]) cube(rail, 0, .10, .078, .45, .80, '#ffcd78', 2);
        });
      } else if (tile === 'D' || tile === 'H') {
        const heaven = tile === 'H';
        const frame = heaven ? '#ffdb7b' : '#7dc7a2';
        const light = heaven ? '#ffeeb3' : '#c5f4d1';
        const opening = heaven ? '#cf92e9' : '#458272';
        orient(x, z, opened, cube => {
          for (const post of [.06,.79]) {
            cube(post, 0, .31, .15, 2.12, .38, frame, 1);
            cube(post-.025, 0, .28, .20, .16, .44, light, 0);
          }
          cube(.06, 1.86, .31, .88, .27, .38, frame, 1);
          cube(.16, 2.13, .35, .68, .11, .30, light, 2);
          cube(.21, .06, .43, .58, 1.80, .13, opening, 2);
          cube(.36, .83, .408, .28, .31, .182, light, 0);
          cube(.45, .75, .393, .10, .47, .212, light, 0);
        });
      }
    }
  }
  return new Float32Array(geometry.data);
});

const vertexSource = `
attribute vec3 position;
attribute vec3 pigment;
attribute float surface;
uniform vec3 camera;
uniform vec3 forward;
uniform vec3 up;
uniform vec3 right;
uniform vec2 lens;
varying vec3 voxel;
varying vec3 tint;
varying float material;
varying float depth;
void main() {
  vec3 relative = position - camera;
  float z = dot(relative, forward);
  vec2 plane = vec2(dot(relative,right), dot(relative,up));
  gl_Position = vec4(plane*lens, z*1.00244 - .09011, z);
  voxel = position;
  tint = pigment;
  material = surface;
  depth = z;
}`;
const fragmentSource = `
precision mediump float;
varying vec3 voxel;
varying vec3 tint;
varying float material;
varying float depth;
void main() {
  vec3 shade = tint;
  if (material > .5) {
    vec3 texel = floor((voxel + .0002) * 15.0);
    float variation = fract(sin(dot(mod(texel,53.0), vec3(17.736,37.952,68.122)))*127.823);
    float speckle = floor(variation*4.0)*.037;
    shade *= .90 + speckle;
    if (material < 1.5) {
      float seam = step(.938,fract(voxel.y / .90 + .001));
      shade *= 1.0 - seam*.22;
    }
  }
  shade = mix(shade, vec3(1.0,.77,.54), smoothstep(5.0,26.0,depth)*.58);
  gl_FragColor = vec4(shade,1.0);
}`;

let viewport;
let attempted = false;

function makeViewport() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha:true, antialias:false, powerPreference:'low-power' });
  if (!gl) return null;
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }

  const vert = compile(gl.VERTEX_SHADER, vertexSource);
  const frag = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);

  const attributes = ['position','pigment','surface'].map(name => gl.getAttribLocation(program,name));
  const uniforms = Object.fromEntries(['camera','forward','up','right','lens'].map(name => [
    name, gl.getUniformLocation(program,name),
  ]));
  const floors = floorMeshes.map(data => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    return buffer;
  });
  return { canvas, gl, attributes, uniforms, floors, dynamic:gl.createBuffer() };
}

function camera(state, field) {
  const { yaw } = state;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const map = levels[state.floor];
  const feet = Math.max(-.5, state.y);
  const target = feet + (state.crouched ? .40 : .76);
  const distance = field.w > field.h ? 4.4 : 4.15;
  const rise = 3.6 - state.pitch * .95;
  let back = distance;
  let height = feet + rise;

  // Shorten the horizontal arm and raise it when the wall behind the hero blocks the view.
  while (back > .16) {
    let clear = true;
    for (let t = .04; t <= 1; t += .04) {
      const x = Math.floor(state.x - sy * back * t);
      const z = Math.floor(state.z - cy * back * t);
      if ((map[z]?.[x] ?? '#') === '#' && feet + .04 + (height - feet) * t < 2.93) {
        clear = false;
        break;
      }
    }
    if (clear) break;
    back *= .67;
    height = Math.max(height, feet + 5.2);
  }

  const lead = back > .9 ? 1.35 : .45;
  const pitch = Math.atan2(target - height, back + lead);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const xLens = 1.0 * Math.max(1, field.h / field.w * .72);
  return {
    position: [state.x - sy * back, height, state.z - cy * back],
    forward: [sy * cp, sp, cy * cp],
    right: [cy, 0, -sy],
    up: [-sy * sp, cp, -cy * sp],
    lens: [xLens, xLens * field.w / field.h],
  };
}

function avatar(state, character, time) {
  const heading = state.facing ?? state.yaw;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const { block, data } = mesh(([x,y,z]) =>
    [state.x + cos*x + sin*z, state.y + y * (state.crouched ? 1 : 1.17), state.z - sin*x + cos*z]);
  const shirt = jerseys[character];
  const pack = ['#343042', '#4277db', '#31484c', '#cfaa83'][character];
  const hair = character === 2 ? '#493338' : '#292432';
  const skin = '#ffc798';
  const step = state.moving ? Math.sin(time * 17) : 0;
  const airborne = Math.abs(state.velocity) > .1;

  if (state.crouched) {
    block(-.145, .15, -.22, .29, .23, .43, shirt);
    block(-.14, .37, -.14, .28, .12, .24, pack);
    for (const side of [-1, 1]) {
      const x = side < 0 ? -.18 : .05;
      const swing = step * side * .09;
      block(x, .045, -.30+swing, .13, .13, .20, '#363143');
      block(side*.19-.055, .07, .06-swing, .11, .12, .27, skin);
    }
    block(-.16, .20, .14, .32, .31, .31, skin);
    block(-.17, .43, .13, .34, .105, .33, hair);
  } else {
    for (const side of [-1, 1]) {
      const x = side < 0 ? -.135 : .015;
      const stride = airborne ? side * .065 : step * side * .105;
      const lift = airborne ? .045 : Math.max(0, stride*.35);
      block(x, lift, -.08+stride, .12, .32, .15, '#373249');
      block(x-.005, lift, -.08+stride, .13, .075, .19, '#eee0cf');
      block(side*.218-.061, .31+(airborne?.12:0), -.065-stride, .122, .36, .13, skin);
      block(side*.218-.068, .535+(airborne?.12:0), -.075-stride, .136, .20, .15, shirt);
    }
    block(-.158, .31, -.104, .316, .43, .21, shirt);
    if (character < 2) {
      block(-.13, .40, -.183, .26, .30, .13, pack);
      block(-.11, .43, -.189, .22, .083, .035, character === 1 ? '#8cb3f1' : '#635d79');
    } else {
      block(.025, .36, -.177, .15, .17, .09, pack);
      block(-.055, .50, -.117, .043, .21, .023, pack);
    }
    block(-.171, .71, -.145, .342, .335, .31, skin);
    block(-.182, .955, -.157, .364, .13, .327, hair);
    block(-.175, .798, -.157, .35, .17, .047, hair);
    if (character === 2) block(.08, .874, .143, .094, .15, .044, hair);
    for (const x of [-.107, .067]) block(x, .853, .164, .04, .042, .016, '#372735');
    block(-.032, .778, .165, .064, .018, .012, '#a85f65');
  }

  return data;
}

function entities(state, character, time) {
  const geometry = mesh();
  const { block } = geometry;
  for (const [z, row] of levels[state.floor].entries()) {
    for (const [x, tile] of [...row].entries()) {
      if (!'+-b'.includes(tile) || isCollected(state,x,z)) continue;
      const y = .28+.10*Math.sin(time*4.8+x*.7+z*.3);
      if (tile === 'b') {
        block(x+.37,y,z+.37,.26,.47,.26,'#663431',1);
        block(x+.36,y+.12,z+.36,.28,.16,.28,'#f4c87f',2);
        block(x+.41,y+.47,z+.41,.18,.17,.18,'#f6a25f',0);
      } else {
        const base = tile === '+' ? '#7adf85' : '#c383f3';
        const accent = tile === '+' ? '#d9ffc4' : '#edd1ff';
        block(x+.29,y,z+.29,.42,.15,.42,base,2);
        block(x+.35,y+.15,z+.35,.30,.13,.30,base,1);
        block(x+.42,y+.28,z+.42,.17,.13,.17,accent,0);
      }
    }
  }
  return new Float32Array(geometry.data.concat(avatar(state, character, time)));
}

function renderWebGL(ctx, state, field, cameraState, dynamic) {
  const { canvas, gl, attributes, uniforms, floors } = viewport;
  const width = Math.max(1, Math.round(field.w * Math.min(devicePixelRatio, 1.5)));
  const height = Math.max(1, Math.round(field.h * Math.min(devicePixelRatio, 1.5)));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0,0,width,height);
  }
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform3fv(uniforms.camera,cameraState.position);
  gl.uniform3fv(uniforms.forward,cameraState.forward);
  gl.uniform3fv(uniforms.up,cameraState.up);
  gl.uniform3fv(uniforms.right,cameraState.right);
  gl.uniform2fv(uniforms.lens,cameraState.lens);

  function draw(buffer, number, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    for (let i = 0; i < attributes.length; i++) {
      gl.enableVertexAttribArray(attributes[i]);
      gl.vertexAttribPointer(attributes[i], i === 2 ? 1 : 3, gl.FLOAT, false, 28, i*12);
    }
    gl.drawArrays(gl.TRIANGLES,0,number);
  }
  draw(floors[state.floor],floorMeshes[state.floor].length/7);
  if (dynamic.length) draw(viewport.dynamic,dynamic.length/7,dynamic);
  ctx.drawImage(canvas,field.x,field.y,field.w,field.h);
}

function renderSoftware(ctx, state, field, cameraState, dynamic) {
  const { position, forward, right, up, lens } = cameraState;
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const faces = [];
  const centerX = field.x+field.w/2;
  const centerY = field.y+field.h/2;
  for (const data of [floorMeshes[state.floor],dynamic]) {
    for (let i = 0; i < data.length; i += 21) {
      const triangle = [];
      for (let p = i; p < i+21; p += 7) {
        const relative = [data[p]-position[0],data[p+1]-position[1],data[p+2]-position[2]];
        triangle.push([dot(relative,right),dot(relative,up),dot(relative,forward)]);
      }
      const clipped = [];
      for (let vertex = 0; vertex < triangle.length; vertex++) {
        const a = triangle[vertex];
        const b = triangle[(vertex+1)%triangle.length];
        if (a[2]>=near) clipped.push(a);
        if ((a[2]>=near) !== (b[2]>=near)) {
          const t = (near-a[2])/(b[2]-a[2]);
          clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]);
        }
      }
      if (clipped.length<3 || clipped.every(p => p[2]>far)) continue;
      const points = clipped.map(([x,y,z]) => [centerX+x/z*lens[0]*field.w/2, centerY-y/z*lens[1]*field.h/2]);
      if (points.every(([x])=>x<field.x) || points.every(([x])=>x>field.x+field.w)
        || points.every(([,y])=>y<field.y) || points.every(([,y])=>y>field.y+field.h)) continue;
      const depth = clipped.reduce((total,p)=>total+p[2],0)/clipped.length;
      const fog = Math.max(0,Math.min(.58,(depth-6)/34));
      const rgb = [data[i+3],data[i+4],data[i+5]].map((amount,j) =>
        Math.round(Math.min(1,amount*(1-fog)+fogColor[j]*fog)*255));
      faces.push({points,depth,fill:'rgb('+rgb.join(',')+')'});
    }
  }
  faces.sort((a,b)=>b.depth-a.depth);
  for (const { points, fill } of faces) {
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = fill;
    ctx.lineWidth = .45;
    ctx.stroke();
  }
}

function drawSky(ctx, field, yaw, pitch) {
  const {x,y,w,h} = field;
  const gradient = ctx.createLinearGradient(0,y,0,y+h);
  const shift = Math.max(.05,Math.min(.91,.64+pitch*.47));
  gradient.addColorStop(0,'#609ad1');
  gradient.addColorStop(shift,'#c9e5ef');
  gradient.addColorStop(1,'#fee1ad');
  ctx.fillStyle = gradient;
  ctx.fillRect(x,y,w,h);
  for (let i = 0; i < 6; i++) {
    const offset = (((i*.214-yaw/(2*Math.PI))%1)+1)%1;
    const cx = x + offset*w*1.27-w*.12;
    const cy = y+h*(.12+(i%3)*.08+pitch*.57);
    const q = Math.max(5,Math.min(w,h)*(.024+(i%2)*.007));
    ctx.fillStyle = '#eefaf1';
    ctx.fillRect(cx-q*2,cy,q*7,q);
    ctx.fillRect(cx,cy-q,q*3,q);
    ctx.fillRect(cx+q,cy-q*2,q*2,q);
    ctx.fillStyle = '#d4e7e9';
    ctx.fillRect(cx-q,cy+q,q*5,q*.44);
  }
}

export function drawWorld(ctx, _art, state, field, character, time) {
  if (field.w <= 0 || field.h <= 0) return;
  if (!attempted) {
    viewport = makeViewport();
    attempted = true;
  }
  const { x,y,w,h } = field;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();
  drawSky(ctx,field,state.yaw,state.pitch);
  const transform = camera(state,field);
  const dynamic = entities(state,character,time);
  if (viewport && !viewport.gl.isContextLost()) renderWebGL(ctx,state,field,transform,dynamic);
  else renderSoftware(ctx,state,field,transform,dynamic);

  ctx.restore();
}
