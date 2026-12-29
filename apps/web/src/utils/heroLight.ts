/**
 * WebGL relighting of the login photo. The twelve sweets are spheres at known
 * positions, so each one gets a real dome normal: a warm light shades them and
 * the view shifts slightly, which gives a flat photo actual volume.
 */

const PHOTO = { width: 1376, height: 768 };

/** Center x, center y and radius of each sweet, in photo pixels. */
const SWEETS = [
  [545, 205, 66], [429, 290, 69], [664, 270, 69], [418, 414, 73],
  [614, 385, 74], [545, 517, 77], [711, 171, 60], [872, 211, 62],
  [974, 297, 66], [808, 346, 67], [960, 421, 70], [766, 530, 73],
];

const INTRO_SECONDS = 2.6;
const POINTER_IDLE_MS = 3500;
const MAX_DPR = 1.5;

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform sampler2D photo;
uniform vec2 canvas;
uniform vec2 size;
uniform vec2 light;
uniform vec2 view;
uniform float zoom;
uniform float power;
uniform vec3 sweets[${SWEETS.length}];

void main() {
  vec2 frag = vec2(gl_FragCoord.x, canvas.y - gl_FragCoord.y);
  float cover = max(canvas.x / size.x, canvas.y / size.y) * zoom;
  vec2 p = (frag - canvas * 0.5) / cover + size * 0.5 + view * 7.0;

  float height = 0.0;
  vec3 normal = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < ${SWEETS.length}; i++) {
    vec2 d = (p - sweets[i].xy) / sweets[i].z;
    float inside = 1.0 - dot(d, d);
    if (inside > 0.0) {
      height = inside;
      vec3 dome = vec3(d, sqrt(inside));
      normal = normalize(mix(vec3(0.0, 0.0, 1.0), dome, smoothstep(0.0, 0.18, inside)));
    }
  }

  vec3 color = texture2D(photo, (p - view * height * 13.0) / size).rgb;

  vec3 toLight = vec3(light - p, 210.0);
  float distance2 = dot(toLight, toLight);
  vec3 l = normalize(toLight);
  float falloff = 1.0 / (1.0 + distance2 / 105000.0);
  float diffuse = max(dot(normal, l), 0.0) * falloff;
  float sheen = pow(max(normalize(l + vec3(0.0, 0.0, 1.0)).z * dot(normal, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 18.0)
    * step(0.001, height) * falloff;

  vec3 ambient = vec3(0.25, 0.20, 0.175);
  vec3 warm = vec3(1.42, 1.02, 0.70);
  vec3 lit = color * (ambient + warm * diffuse * power);
  lit += vec3(1.0, 0.66, 0.38) * sheen * 0.10 * power;
  gl_FragColor = vec4(lit, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/** Starts the scene. Returns a cleanup, or null when WebGL is unavailable. */
export function startHeroLight(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
): (() => void) | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uCanvas = uniform('canvas');
  const uLight = uniform('light');
  const uView = uniform('view');
  const uZoom = uniform('zoom');
  const uPower = uniform('power');
  gl.uniform2f(uniform('size'), PHOTO.width, PHOTO.height);
  gl.uniform3fv(uniform('sweets'), new Float32Array(SWEETS.flat()));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform2f(uCanvas, canvas.width, canvas.height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // Light position from -1 to 1 on both axes. It enters from the far left.
  let x = -1.5;
  let y = -0.5;
  let pointer = { x: 0, y: 0, at: -Infinity };
  function onPointerMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    pointer = {
      x: (event.clientX / window.innerWidth) * 2 - 1,
      y: (event.clientY / window.innerHeight) * 2 - 1,
      at: performance.now(),
    };
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const startedAt = performance.now();
  let last = startedAt;
  let frame = 0;

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const time = Math.max(0, (now - startedAt) / 1000);

    const following = now - pointer.at < POINTER_IDLE_MS;
    const targetX = following ? pointer.x : Math.sin(time * 0.32) * 0.5;
    const targetY = following ? pointer.y : Math.cos(time * 0.23) * 0.4 - 0.1;
    const ease = 1 - Math.exp(-dt * (following ? 4.5 : 1.3));
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;

    const intro = 1 - Math.pow(1 - Math.min(time / INTRO_SECONDS, 1), 4);
    const zoom = 1.2 - intro * 0.14;
    const cover = Math.max(canvas.width / PHOTO.width, canvas.height / PHOTO.height) * zoom;

    gl!.uniform2f(
      uLight,
      PHOTO.width / 2 + (x * canvas.width) / 2 / cover,
      PHOTO.height / 2 + (y * canvas.height) / 2 / cover,
    );
    gl!.uniform2f(uView, x, y);
    gl!.uniform1f(uZoom, zoom);
    gl!.uniform1f(uPower, 0.35 + intro * 0.75);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  };
}
