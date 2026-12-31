// The scene behind the title. A picture of how near each pixel is lets the camera move a little, as if the scene were 3D.
// Without WebGL 2, or when the visitor prefers less motion, the plain picture stays.
{
const canvas = document.getElementById('fire'), hero = canvas.parentElement;
const FLAME = [0.745, 0.37], NARROW = 700, SPARKS = 46;
// The size of the scene's picture, and the part of it that must stay in view: the same as object-position in style.css.
const RATIO = 2560 / 1575, focus = () => innerWidth <= NARROW ? [0.77, 0] : [0.74, 0.4];

const SCENE_V = `#version 300 es
out vec2 at;
void main(){ at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0, 1); at.y = 1. - at.y; }`;
const SCENE_F = `#version 300 es
precision highp float;
in vec2 at; out vec4 color;
uniform sampler2D scene, near;
uniform vec2 size, start, camera; uniform float time;
void main(){
  vec2 uv = start + at * size;
  // Walks from the front to the back until it meets the scene. The flame's distance stays in place.
  vec2 found = uv; float before = 0., last = 1.;
  for (int i = 0; i <= 14; i++) {
    float level = 1. - float(i) / 14.;
    vec2 p = uv + camera * (level - .55);
    float here = texture(near, p).r;
    if (here >= level) {
      float a = here - level, b = last - before;
      found = mix(p, uv + camera * (last - .55), a / max(a + b, 1e-4));
      break;
    }
    before = here; last = level; found = p;
  }
  vec2 away = (uv - vec2(${FLAME})) * vec2(${RATIO.toFixed(4)}, 1);
  float glow = exp(-dot(away, away) * 9.);
  float flicker = sin(time * 2.1) * .5 + sin(time * 3.7 + 1.) * .3 + sin(time * 6.3) * .2;
  vec3 c = texture(scene, found).rgb;
  color = vec4(c * (1. + glow * (.05 + .07 * flicker)), 1);
}`;
const SPARK_V = `#version 300 es
uniform vec2 size, start, camera, screen; uniform float time;
out float heat;
float dice(float n){ return fract(sin(n * 12.9898) * 43758.547); }
void main(){
  float i = float(gl_VertexID), life = time / (6. + 5. * dice(i + .1)) + dice(i + .2), age = fract(life);
  float round = i + floor(life) * 97.;
  float close = .3 + .7 * dice(i + .4);
  vec2 p = vec2(${FLAME[0]} + (dice(round + .3) - .5) * mix(.3, 1.3, close), 1.05 - age * (.5 + .7 * dice(i + .5)));
  p.x += .012 * sin(time * .9 + i);
  p = (p - camera * (close - .2) - start) / size;
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1);
  gl_PointSize = max(2., screen.y * .0058 * close * (1. - .5 * age));
  heat = min(age * 8., 1.) * (1. - age);
}`;
const SPARK_F = `#version 300 es
precision mediump float;
in float heat; out vec4 color;
void main(){ color = vec4(mix(vec3(1., .42, .16), vec3(1., .86, .5), heat), 1) * heat; }`;

const loaded = src => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });

async function start() {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const pictures = await Promise.all([loaded('img/scene.webp'), loaded('img/depth.webp')]);
  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    return { p, at: name => gl.getUniformLocation(p, name) };
  };
  const scene = program(SCENE_V, SCENE_F), sparks = program(SPARK_V, SPARK_F);
  pictures.forEach((picture, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  });
  gl.useProgram(scene.p);
  gl.uniform1i(scene.at('near'), 1);
  gl.bindVertexArray(gl.createVertexArray());
  gl.blendFunc(gl.ONE, gl.ONE);

  let size = [1, 1], corner = [0, 0];
  const fit = () => {
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(hero.clientWidth * scale);
    canvas.height = Math.round(hero.clientHeight * scale);
    const ratio = canvas.width / canvas.height, f = focus();
    // A little closer than the picture, so that its edges never show when the camera moves.
    size = (ratio > RATIO ? [1, RATIO / ratio] : [ratio / RATIO, 1]).map(s => s * .96);
    corner = size.map((s, i) => (1 - s) * Math.min(.98, Math.max(.02, f[i])));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const resized = new ResizeObserver(fit);
  resized.observe(hero);
  fit();

  let mouse = [0, 0], eye = [0, 0], visible = true, asked = 0, last = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });

  const draw = now => {
    asked = requestAnimationFrame(draw);
    // 60 frames a second are enough, also on a 240 Hz screen.
    if (now - last < 15) return;
    const passed = Math.min(now - last, 100); last = now;
    const time = now / 1000, ease = 1 - Math.exp(-passed / 260);
    const wish = [mouse[0] + .35 * Math.sin(time * .35), mouse[1] * .6 + .25 * Math.sin(time * .27)];
    eye = eye.map((e, i) => e + (wish[i] - e) * ease);
    for (const [part, count, mode] of [[scene, 3, gl.TRIANGLES], [sparks, SPARKS, gl.POINTS]]) {
      gl.useProgram(part.p);
      gl.uniform2fv(part.at('size'), size);
      gl.uniform2fv(part.at('start'), corner);
      gl.uniform2f(part.at('camera'), eye[0] * .032, eye[1] * .024);
      gl.uniform2f(part.at('screen'), canvas.width, canvas.height);
      gl.uniform1f(part.at('time'), time % 3600);
      part === sparks ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND);
      gl.drawArrays(mode, 0, count);
    }
    canvas.classList.add('on');
  };
  // Nothing is drawn while the scene is out of sight.
  const play = () => { cancelAnimationFrame(asked); if (visible && !document.hidden) asked = requestAnimationFrame(draw); };
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); });
  seen.observe(hero);
  document.addEventListener('visibilitychange', play);
  canvas.addEventListener('webglcontextlost', () => { visible = false; seen.disconnect(); play(); canvas.classList.remove('on'); });
}
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) start().catch(e => console.warn('The still picture stays:', e));
}
