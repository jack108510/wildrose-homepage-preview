// The bridge: a suspension bridge that rises out of the clouds, joins in the
// middle, then carries two streams of light (questions one way, answers back).
(function () {
  var canvas = document.getElementById("scene");
  var T = window.THREE, renderer;
  function fallback() { document.documentElement.classList.add("no-webgl"); }
  if (!T) return fallback();
  try { renderer = new T.WebGLRenderer({canvas: canvas, alpha: true, antialias: true, powerPreference: "high-performance"}); }
  catch (e) { return fallback(); }

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HALF = 30, END = 62, DECK = 4, TOP = 19, SIDE = 1.7;
  var scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, 0.5, 400);
  scene.fog = new T.Fog(0x190c07, 45, 170);

  scene.add(new T.HemisphereLight(0x8f7a70, 0x1a0c07, .9));
  var sun = new T.DirectionalLight(0xffc09a, 3.6); sun.position.set(-60, 26, -14); scene.add(sun);
  var fill = new T.DirectionalLight(0xb08a78, .5); fill.position.set(-40, 14, 40); scene.add(fill);

  var U = {uL: {value: END}, uH: {value: -6}, uEdge: {value: 1}, uT: {value: 0}, uFlow: {value: 0}, uWave: {value: -10}, uSurge: {value: 0}, uFar: {value: 0}};
  function ease(a, b, t) { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t; }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function inOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // Shared build-up effect: hide what is not built yet, glow at the growing edge.
  function steel(color, tower, opts) {
    var m = new T.MeshStandardMaterial(Object.assign({transparent: true, color: color, roughness: .48, metalness: .55}, opts || {}));
    m.onBeforeCompile = function (s) {
      s.uniforms.uL = U.uL; s.uniforms.uH = U.uH; s.uniforms.uEdge = U.uEdge; s.uniforms.uFar = U.uFar;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvW=(modelMatrix*wp_).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;uniform float uL,uH,uEdge,uFar;")
        .replace("#include <clipping_planes_fragment>", "float d_=" + (tower ? "uH-vW.y" : "abs(vW.x)-uL") + ";if(d_<0.)discard;")
        .replace("#include <opaque_fragment>", "outgoingLight+=vec3(1.,.42,.12)*uEdge*(3.*exp(-d_*2.4)+.5*exp(-d_*.5));\n#include <opaque_fragment>\ngl_FragColor.a*=(1.-smoothstep(36.,56.,vW.x))*mix(1.,smoothstep(-56.,-36.,vW.x),uFar)*smoothstep(-10.,-1.5,vW.y);");
    };
    m.customProgramCacheKey = function () { return tower ? "tower" : "span"; };
    return m;
  }
  var dark = steel(0x2a2523, false, {roughness: .7, metalness: .2}), towerMat = steel(0x332d2b, true, {roughness: .55, metalness: .3}),
    cableMat = steel(0x4a403c, false, {roughness: .5, metalness: .2, emissive: 0x1c0c0c});

  // --- instanced beams ---
  var up = new T.Vector3(0, 1, 0);
  function beams(list, mat, round) {
    var g = round ? new T.CylinderGeometry(.5, .5, 1, 6) : new T.BoxGeometry(1, 1, 1);
    var mesh = new T.InstancedMesh(g, mat, list.length), o = new T.Object3D();
    list.forEach(function (b, i) {
      var a = new T.Vector3().fromArray(b[0]), c = new T.Vector3().fromArray(b[1]), v = c.clone().sub(a), l = v.length();
      o.position.copy(a).add(c).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, v.normalize());
      o.scale.set(b[2], l, b[3] || b[2]); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.frustumCulled = false; scene.add(mesh);
  }

  function cableY(x) {
    var a = Math.abs(x);
    if (a <= HALF) return DECK + 1.1 + (TOP - DECK - 1.1) * Math.pow(a / HALF, 2);
    var k = (a - HALF) / (END - HALF);
    return TOP + (DECK + .2 - TOP) * k - 7 * k * (1 - k);
  }

  // --- deck: slab + truss ---
  var truss = [], x, s;
  var slab = new T.Mesh(new T.BoxGeometry(END * 2, .22, SIDE * 2 + .5, 1, 1, 1), dark); slab.position.y = DECK; scene.add(slab);
  for (s = -1; s <= 1; s += 2) {
    var z = s * SIDE;
    for (x = -END; x < END; x += 2) {
      truss.push([[x, DECK - 1.15, z], [x + 2, DECK - 1.15, z], .13]);
      truss.push([[x, DECK, z], [x, DECK - 1.15, z], .08]);
      truss.push([[x, DECK - 1.15, z], [x + 1, DECK, z], .07]);
      truss.push([[x + 1, DECK, z], [x + 2, DECK - 1.15, z], .07]);
      truss.push([[x, DECK + .5, z * 1.1], [x + 2, DECK + .5, z * 1.1], .045]);
    }
  }
  for (x = -END; x < END; x += 2) truss.push([[x, DECK - 1.15, -SIDE], [x, DECK - 1.15, SIDE], .1]);
  beams(truss, dark);

  // --- cables + hangers ---
  var hang = [], bulbs = [];
  for (s = -1; s <= 1; s += 2) {
    var pts = [];
    for (x = -END; x <= END; x += 1) pts.push(new T.Vector3(x, cableY(x), s * SIDE));
    scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 260, .1, 8), cableMat));
    for (x = -END + 2; x < END - 1; x += 1.5) {
      if (Math.abs(Math.abs(x) - HALF) < 1) continue;
      hang.push([[x, DECK, s * SIDE], [x, cableY(x), s * SIDE], .045]);
      bulbs.push(x, cableY(x) + .16, s * SIDE);
    }
  }
  beams(hang, cableMat, true);

  // --- towers: stepped legs, portals, crown ---
  var tw = [];
  [-HALF, HALF].forEach(function (tx) {
    [-1, 1].forEach(function (s) {
      var z = s * SIDE;
      tw.push([[tx, -12, z], [tx, DECK + 1, z], 1.5, 1.05]);
      tw.push([[tx, DECK + 1, z], [tx, 11, z], 1.2, .86]);
      tw.push([[tx, 11, z], [tx, 15.6, z], 1, .72]);
      tw.push([[tx, 15.6, z], [tx, TOP + .5, z], .82, .6]);
      tw.push([[tx, TOP + .5, z], [tx, TOP + 1.1, z], .5, .36]);
      // fluting: thin raised ribs catch the light
      [-.34, 0, .34].forEach(function (f) { tw.push([[tx + f, -12, z + s * .5], [tx + f, 15.2, z + s * .36], .1, .14]); });
    });
    [[DECK - .9, 1], [8.2, .7], [11.2, .8], [14.6, .7], [TOP - .3, .9]].forEach(function (b) {
      tw.push([[tx, b[0] - b[1] / 2, 0], [tx, b[0] + b[1] / 2, 0], .7, SIDE * 2]);
    });
    tw.push([[tx, -4, -SIDE], [tx, 2.4, SIDE], .3]); tw.push([[tx, -4, SIDE], [tx, 2.4, -SIDE], .3]);
  });
  beams(tw, towerMat);

  // --- light: pure additive over the page, so the sky shows through ---
  function add(o) {
    return new T.ShaderMaterial(Object.assign({transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation,
      blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor}, o));
  }
  // cable lamps
  var bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(bulbs, 3));
  var lampMat = add({uniforms: {uL: U.uL, uT: U.uT, uWave: U.uWave, uPx: {value: 1}},
    vertexShader: "uniform float uL,uT,uWave,uPx;varying float vB;void main(){float a=abs(position.x);float on=step(uL,a);" +
      "float w=exp(-pow((a-uWave)*.35,2.));float tw=.85+.15*sin(uT*1.3+position.x*2.1+position.z);vB=on*(.75*tw+1.8*w)*(1.-smoothstep(36.,54.,position.x));" +
      "vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=uPx*(1.+w*.8)/-p.z;}",
    fragmentShader: "varying float vB;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-d),3.)*.7+smoothstep(.22,.08,d);gl_FragColor=vec4(vec3(1.,.5,.2)*g*vB*1.25,1.);}"});
  var lamps = new T.Points(bg, lampMat); lamps.frustumCulled = false; scene.add(lamps);

  // streams: strands that weave along the roadway like a voice wave
  function strand(i, dir, r, gain) {
    var g = new T.CylinderGeometry(r, r, END * 2, 8, 420, true); g.rotateZ(-Math.PI / 2);
    var m = add({side: T.DoubleSide, uniforms: {uT: U.uT, uFlow: U.uFlow, uSurge: U.uSurge, uI: {value: i}, uDir: {value: dir}, uGain: {value: gain},
        uC: {value: new T.Color().setRGB.apply(new T.Color(), dir > 0 ? [1, .3, .07] : [1, .62, .36])}},
      vertexShader: "uniform float uT,uI,uDir;varying float vX;varying float vF;void main(){vec3 p=position;vX=p.x;" +
        "float env=.35+.65*pow(sin(p.x*.05+uI*1.7+uT*.12*uDir),2.);" +
        "p.y+=" + (DECK + 1.15).toFixed(2) + "+env*(.95*sin(p.x*.33-uDir*uT*.9+uI*1.1)+.2*sin(p.x*.81-uDir*uT*1.4+uI*2.3));" +
        "p.z+=uDir*.62+.5*cos(p.x*.21-uDir*uT*.5+uI*2.);" +
        "vec4 v=modelViewMatrix*vec4(p,1.);vec3 n=normalize(normalMatrix*normal);vF=abs(dot(n,normalize(-v.xyz)));gl_Position=projectionMatrix*v;}",
      fragmentShader: "uniform float uT,uFlow,uI,uDir,uGain,uSurge;uniform vec3 uC;varying float vX;varying float vF;" +
        "float comet(float k,float sp,float o){float f=fract(uDir*vX*k-uT*sp+o);f=1.-f;return pow(f,9.)*smoothstep(1.,.985,f);}" +
        "void main(){float open=smoothstep(0.,1.,uFlow*1.25-abs(vX)/" + END + ".*1.);" +
        "float c=comet(.017,.15,uI*.37)+.7*comet(.026,.21,uI*.61+.3);float b=.2+2.2*c+uSurge*1.2;" +
        "float ends=1.-smoothstep(34.,54.,vX);" +
        "gl_FragColor=vec4(mix(uC,vec3(1.,.95,.86),min(1.,c*.7))*b*uGain*pow(vF,1.6)*open*ends,1.);}"});
    var mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  }
  for (var i = 0; i < 4; i++) [1, -1].forEach(function (d) { strand(i + (d < 0 ? .5 : 0), d, .04, 1.35); strand(i + (d < 0 ? .5 : 0), d, .4, .17); });

  [-1.55, 1.55].forEach(function (z) {
    var g = new T.CylinderGeometry(.03, .03, END * 2, 6, 1, true); g.rotateZ(-Math.PI / 2);
    var m = new T.Mesh(g, add({uniforms: {uL: U.uL, uFar: U.uFar},
      vertexShader: "varying float vX;void main(){vX=position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying float vX;uniform float uL,uFar;void main(){if(abs(vX)<uL)discard;float a=(1.-smoothstep(36.,54.,vX))*mix(1.,smoothstep(-54.,-36.,vX),uFar);gl_FragColor=vec4(vec3(1.,.42,.14)*.75*a,1.);}"}));
    m.position.set(0, DECK + .16, z); m.frustumCulled = false; scene.add(m);
  });

  // the flash when both halves meet
  var flashMat = add({uniforms: {uA: {value: 0}}, depthTest: false,
    vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy,0.,0.));}",
    fragmentShader: "varying vec2 q;uniform float uA;void main(){float d=length(q);float g=pow(max(0.,1.-d),4.)+.9*pow(max(0.,1.-abs(q.x)),3.)*exp(-abs(q.y)*70.);gl_FragColor=vec4(vec3(1.,.68,.38)*g*uA,1.);}"});
  var flash = new T.Mesh(new T.PlaneGeometry(44, 44), flashMat); flash.position.set(0, DECK + .6, 0); flash.renderOrder = 5; flash.frustumCulled = false; scene.add(flash);

  // --- clouds around the piers ---
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function puff(k) {
    var W = 384, H = 192, c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d"), im = g.createImageData(W, H), D = new Float32Array(W * H), grid = [], n;
    for (n = 0; n < 4096; n++) grid.push(rnd());
    function noise(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      function at(a, b) { return grid[((b & 63) << 6) | (a & 63)]; }
      return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
    }
    function clamp(v) { return Math.min(1, Math.max(0, v)); }
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var f = 0, a = .5, q = 1 / 44;
      for (n = 0; n < 5; n++) { f += a * noise(x * q + k * 9, y * q * 1.35 + n * 11); a *= .52; q *= 2.05; }
      var ex = (x - W / 2) / (W * .48), ey = (y - H * .56) / (H * (y < H * .56 ? .5 : .4));
      D[y * W + x] = clamp((f * 1.55 - .12 - (ex * ex + ey * ey) * .85) * 1.9);
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      n = y * W + x; var d = D[n], o = D[Math.max(0, y - 9) * W + Math.max(0, x - 7)];
      var lit = clamp(.34 + (d - o) * 1.25 - (y / H - .5) * .5), e = n * 4;
      var w = Math.pow(lit, 1.7); im.data[e] = 7 + 150 * w; im.data[e + 1] = 5 + 58 * w; im.data[e + 2] = 4 + 26 * w;
      im.data[e + 3] = 255 * d * d * (3 - 2 * d);
    }
    g.putImageData(im, 0, 0);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  var tex = [puff(0), puff(1), puff(2)], clouds = [];
  for (i = 0; i < 44; i++) {
    var sp = new T.Sprite(new T.SpriteMaterial({map: tex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: .5 + rnd() * .4}));
    var w = 22 + rnd() * 24, cz = -26 + rnd() * 38;
    sp.position.set(-46 + rnd() * 130, -3.6 + rnd() * 2.6 - Math.max(0, cz) * .16, cz); sp.scale.set(w, w * .46, 1);
    sp.userData = {x: sp.position.x, v: .12 + rnd() * .25, p: rnd() * 6}; clouds.push(sp); scene.add(sp);
  }

  // --- camera: one pose per section, and scrolling flies between them ---
  // [position, look-at, field of view]
  var WIDE = [
    [[-54, 11.5, 36], [-6.5, 15.4, 0], 34],
    [[-58, 14.5, 0], [-14, 7.5, 0], 40],
    [[-41, 6.5, 0], [0, 6.9, 0], 46],
    [[-9, 6.4, -7.5], [16, 7.6, -1], 46],
    [[10, 6.2, -11], [30, 11.6, -.5], 50],
    [[-6, 17, -66], [0, 18, 0], 40]
  ], TALL = [
    [[-58, 16, 30], [10, 25.5, 0], 40],
    [[-60, 15, 0], [-14, 7.5, 0], 52],
    [[-41, 6.5, 0], [0, 6.9, 0], 62],
    [[-9, 6.6, -8], [16, 7.6, -1], 62],
    [[6, 6.4, -14], [30, 11, 0], 62],
    [[-52, 19, -44], [6, 20, 0], 46]
  ];
  var stops = [].slice.call(document.querySelectorAll("[data-stop]")), shade = document.getElementById("shade"), sky = document.querySelector(".sky"), mids = [];
  var pos = new T.Vector3(), look = new T.Vector3(), mx = 0, my = 0, sx = 0, sy = 0, prog = null, W, H, tall;
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = W < 761 || W < H;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    lampMat.uniforms.uPx.value = Math.max(H, tall ? 0 : 900) * dpr * (tall ? 1.1 : 1.7);
    mids = stops.map(function (el) { var b = el.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
    mids[0] = H / 2; mids[mids.length - 1] = document.documentElement.scrollHeight - innerHeight / 2;
  }
  function target() {
    var y = scrollY + innerHeight / 2, i = 0;
    if (y <= mids[0]) return 0;
    while (i < mids.length - 2 && y > mids[i + 1]) i++;
    return i + Math.min(1, (y - mids[i]) / (mids[i + 1] - mids[i]));
  }
  function smooth(f) { return f * f * (3 - 2 * f); }
  function pose(p) {
    var K = tall ? TALL : WIDE, i = Math.min(K.length - 2, Math.floor(p)), f = p - i;
    f = f * .45 + smooth(f) * .55;
    function mix(n, k) { return K[i][n][k] + (K[i + 1][n][k] - K[i][n][k]) * f; }
    pos.set(mix(0, 0), mix(0, 1), mix(0, 2));
    // Stay centred until we are through the first tower, then swing out to the side.
    if (i === 2) pos.z = K[2][0][2] + (K[3][0][2] - K[2][0][2]) * smooth(Math.max(0, (p - i - .46) / .54));
    look.set(mix(1, 0), mix(1, 1), mix(1, 2));
    camera.fov = K[i][2] + (K[i + 1][2] - K[i][2]) * f;
    // While a step is showing, slide the scene clear of the text.
    var step = Math.min(1, Math.max(0, p)) * Math.min(1, Math.max(0, 5 - p)); step = smooth(step);
    var full = tall ? H : Math.max(H, 900), hero = 1 - step;
    camera.aspect = W / full;
    camera.setViewOffset(W, full, tall ? 0 : -W * .17 * step, (full - H) * ((p > 2 ? .8 : .35) * hero + .5 * step) + (tall ? H * .2 * step : 0), W, H);
    shade.style.opacity = step; sky.style.transform = "translate3d(" + (2 - p * .8).toFixed(3) + "%," + (-p * .5).toFixed(3) + "%,0)"; U.uFar.value = smooth(Math.min(1, Math.max(0, p - 4)));
  }
  addEventListener("resize", function () { size(); if (still) frame(20); });
  addEventListener("load", size);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  if (still) addEventListener("scroll", function () { frame(20); }, {passive: true});
  if (matchMedia("(hover:hover)").matches) addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

  var surgeAt = -99, now = 0;
  window.bridgeSurge = function () { surgeAt = now; };

  function frame(t) {
    now = t; U.uT.value = t;
    U.uH.value = -6 + 28 * outCubic(ease(.2, 2.2, t));
    U.uL.value = END * (1 - inOut(ease(.7, 3.3, t))) - .01;
    U.uEdge.value = 1 - ease(3.2, 4.2, t);
    U.uFlow.value = 2 * ease(3.2, 5.6, t);
    U.uWave.value = t < 3.25 ? -20 : (t - 3.25) * 34;
    if (t - surgeAt < 3) { U.uWave.value = (t - surgeAt) * 34; U.uSurge.value = Math.exp(-(t - surgeAt) * 1.6); } else U.uSurge.value = 0;
    var f = t - 3.2; flashMat.uniforms.uA.value = f < 0 ? 0 : Math.min(1, f / .12) * Math.exp(-f * 1.7) * 1.5;
    clouds.forEach(function (c) { c.position.x = c.userData.x + Math.sin(t * .05 * c.userData.v * 8 + c.userData.p) * 3; });
    sx += (mx - sx) * .04; sy += (my - sy) * .04;
    var goal = target(), dt = t - (frame.t || t); frame.t = t;
    if (still) prog = Math.round(goal); // reduced motion: cut between views, no flight
    else prog = prog === null ? goal : prog + (goal - prog) * (1 - Math.exp(-dt * 5.5));
    pose(prog);
    var intro = (1 - outCubic(ease(0, 5, t))) * Math.max(0, 1 - prog), sway = prog < 1 ? 1 : .22;
    camera.position.set(pos.x - intro * 9 + (sx * 3 + Math.sin(t * .11) * .7) * sway, pos.y + intro * 3 + (Math.sin(t * .17) * .25 - sy * 1.6) * sway, pos.z + intro * 6);
    camera.lookAt(look); renderer.render(scene, camera);
  }

  size(); canvas.classList.add("on");
  document.documentElement.classList.add("live");
  if (still) return frame(20);
  // Stop drawing while the bridge is scrolled out of view.
  var visible = true;
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; }).observe(canvas);
  var last = null, clock = 0;
  (function loop(ms) {
    if (last !== null && ms) clock += Math.min(.25, Math.max(0, (ms - last) / 1000));
    last = ms || null; if (visible) frame(clock); requestAnimationFrame(loop);
  })();
})();
