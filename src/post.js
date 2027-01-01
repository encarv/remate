// The last pass on the picture: the scene is drawn with its full range of light, then come the glow round what is brighter
// than white, the dark corners and the colour curve. Before it, the floor gets its mirror: the hall seen from under the court.
import * as THREE from 'three';

const MIRROR = 1; // the layer of what the floor shows
export const mirrored = (o) => o.traverse((x) => x.layers.enable(MIRROR));

// What the floor shader reads. `on` is off on a slow machine.
const glass = { seen: { value: null }, size: { value: new THREE.Vector2(1, 1) }, on: { value: 0 } };
// Varnish on a floor material: `shine` is how much of the mirror it gives back from above. Flat to the floor it gives nearly all.
export function varnish(mat, shine) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { seen: glass.seen, glass: glass.size, mirror: glass.on, shine: { value: shine } });
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D seen; uniform vec2 glass; uniform float mirror, shine;')
      .replace('#include <opaque_fragment>', `if (mirror > 0.) {
        vec2 at = gl_FragCoord.xy / glass;
        at.x = 1. - at.x + (diffuseColor.r - 0.4) * 0.006; // no two planks lie quite flat
        vec3 back = vec3(0.);
        for (int i = -3; i <= 3; i++) back += min(textureLod(seen, at + vec2(0., float(i) * 0.004), 1.).rgb, vec3(2.)) * (4. - abs(float(i))) / 16.;
        float away = 1. - saturate(dot(normal, normalize(vViewPosition)));
        float part = shine * (1. + 5. * away * away * away * away);
        outgoingLight = outgoingLight * (1. - min(part, 0.6) * 0.5) + back * part;
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'varnish';
  return mat;
}

// A mark that has to keep its own colour, like the arrow on the floor. The picture's alpha says how much of a pixel is one:
// those get no glow and no colour curve.
export function plain(mat) {
  return Object.assign(mat, {
    toneMapped: false, transparent: true, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

const SIZES = 6; // of the glow, each half of the one before
export function buildPost(renderer, scene) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const full = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const under = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const small = Array.from({ length: SIZES }, () => new THREE.WebGLRenderTarget(1, 1, half));
  glass.seen.value = under.texture;

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(sheet), nobody = new THREE.Camera();
  sheet.frustumCulled = false;
  const pass = (uniforms, body, more) => new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, ...more,
    uniforms: { from: { value: null }, px: { value: new THREE.Vector2() }, ...uniforms },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 at; uniform sampler2D from; uniform vec2 px; ${body}`,
  });
  // Only what is brighter than lit wood or a white shirt. A single very bright point is held back, or it flickers.
  const pick = pass({}, `vec3 one(vec2 o) { vec4 c = texture2D(from, at + o * px); float top = max(c.r, max(c.g, c.b)); return c.rgb * clamp(c.a, 0., 1.) * smoothstep(1.05, 1.9, top) / (1. + 0.12 * top); }
    void main() { gl_FragColor = vec4((one(vec2(-1, -1)) + one(vec2(1, -1)) + one(vec2(-1, 1)) + one(vec2(1, 1))) * 0.25, 1.); }`);
  const down = pass({}, `void main() { gl_FragColor = (texture2D(from, at) * 4. + texture2D(from, at - px) + texture2D(from, at + px) + texture2D(from, at + vec2(px.x, -px.y)) + texture2D(from, at - vec2(px.x, -px.y))) / 8.; }`);
  const up = pass({}, `void main() { vec2 d = px; gl_FragColor = vec4((texture2D(from, at + vec2(d.x, 0.)).rgb + texture2D(from, at - vec2(d.x, 0.)).rgb + texture2D(from, at + vec2(0., d.y)).rgb + texture2D(from, at - vec2(0., d.y)).rgb) / 6.
    + (texture2D(from, at + d * 0.5).rgb + texture2D(from, at - d * 0.5).rgb + texture2D(from, at + vec2(d.x, -d.y) * 0.5).rgb + texture2D(from, at - vec2(d.x, -d.y) * 0.5).rgb) / 12., 1.); }`,
  { blending: THREE.AdditiveBlending, transparent: true });
  const last = pass({ glow: { value: small[0].texture }, much: { value: 0 }, wide: { value: 1 } }, `uniform sampler2D glow; uniform float much, wide;
    void main() {
      vec4 c = texture2D(from, at);
      vec2 off = (at - 0.5) * vec2(mix(1., wide, 0.5), 1.);
      float corner = 1. - 0.62 * smoothstep(0.3, 1.02, length(off));
      vec3 lit = toneMapping((c.rgb + texture2D(glow, at).rgb * much) * corner);
      c.rgb = mix(c.rgb, lit, clamp(c.a, 0., 1.));
      gl_FragColor = linearToOutputTexel(vec4(c.rgb, 1.));
      gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.; // no bands in the dark
    }`, { toneMapped: true });

  const run = (mat, from, to) => {
    sheet.material = mat;
    mat.uniforms.from.value = from.texture;
    mat.uniforms.px.value.set(1 / from.width, 1 / from.height);
    renderer.setRenderTarget(to);
    renderer.render(flat, nobody);
  };
  const below = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4().makeScale(1, -1, 1), side = new THREE.Matrix4().makeScale(-1, 1, 1);
  below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false;
  below.layers.set(MIRROR);

  const size = new THREE.Vector2();
  const post = {
    mirror: true, glow: true, // off on a slow machine
    draw(camera) {
      renderer.getDrawingBufferSize(size);
      if (size.x !== full.width || size.y !== full.height) {
        full.setSize(size.x, size.y);
        under.setSize(Math.ceil(size.x * 0.4), Math.ceil(size.y * 0.4));
        small.forEach((t, i) => t.setSize(Math.max(1, size.x >> i + 1), Math.max(1, size.y >> i + 1)));
        glass.size.value.copy(size);
        last.uniforms.wide.value = size.x / size.y;
      }
      const { shadowMap, autoClear } = renderer;
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      glass.on.value = +post.mirror;
      scene.matrixWorldAutoUpdate = false;
      if (post.mirror) { // the camera under the floor sees it turned left to right, and the floor turns it back
        below.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(side);
        below.matrixWorldInverse.copy(below.matrixWorld).invert();
        below.projectionMatrix.copy(camera.projectionMatrix);
        below.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        shadowMap.autoUpdate = false; // those of the last frame will do
        renderer.setRenderTarget(under);
        renderer.render(scene, below);
        shadowMap.autoUpdate = true;
      }
      renderer.setRenderTarget(full);
      renderer.render(scene, camera);
      scene.matrixWorldAutoUpdate = true;
      if (post.glow) {
        run(pick, full, small[0]);
        for (let i = 1; i < SIZES; i++) run(down, small[i - 1], small[i]);
        renderer.autoClear = false;
        for (let i = SIZES - 1; i; i--) run(up, small[i], small[i - 1]);
        renderer.autoClear = autoClear;
      }
      last.uniforms.much.value = post.glow ? 0.3 : 0;
      run(last, full, null);
    },
  };
  return post;
}
