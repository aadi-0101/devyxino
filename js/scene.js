/* All 3D objects. One WebGL renderer draws each visible object and copies it into that slot's 2D canvas,
   so phones only ever hold one 3D context for models. Still images remain if anything fails. */
(() => {
  const low = device.small;
  const PX = low ? 520 : 880;
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: low ? "low-power" : "high-performance" }); }
  catch (err) { device.no3d("WebGL could not start", err); return; }
  R.setSize(PX, PX, false);
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
  const V = THREE.Vector2, PI = Math.PI, seg = low ? 48 : 80;

  /* studio reflections: this is what makes metal look like metal */
  const studio = new THREE.Scene(); studio.background = new THREE.Color(0x060402);
  [[0,9,2,12,5,0xfff4d6],[-9,2,3,3,12,0xffc552],[9,1,4,2,12,0xffffff],[4,4,9,3,3,0xfff0c8],[-5,-2,8,6,1,0xffb733],[0,-9,0,14,14,0x4a3210],[0,2,-10,12,2,0xffc552],[-3,5,8,1,8,0xffffff]]
    .forEach(([x,y,z,w,h,c]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), side: 2 })); m.position.set(x,y,z); m.lookAt(0,0,0); studio.add(m); });
  const sky = document.createElement("canvas"); sky.width = 512; sky.height = 256;
  const sg = sky.getContext("2d");
  ["#050301","#5a3c0c","#0a0602","#c9952f","#100a03","#2a1b06","#e9bd58","#080502","#050301"].forEach((c,i,all) => {
    const gr = sg.createLinearGradient(i*64,0,i*64+64,90); gr.addColorStop(0,c); gr.addColorStop(1,all[i+1] || c); sg.fillStyle = gr; sg.fillRect(i*64,0,65,256); });
  const skyTex = new THREE.CanvasTexture(sky); skyTex.encoding = THREE.sRGBEncoding;
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(30,48,24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(R), envMap = pm.fromScene(studio, .02).texture; pm.dispose();

  const tex = (w, h, paint) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const brushed = tex(256, 256, (g,w,h) => { g.fillStyle = "#bbb"; g.fillRect(0,0,w,h);
    for (let i = 0; i < 900; i++) { const v = 130 + Math.random()*125 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(0, Math.random()*h, w, 1); } });
  brushed.encoding = THREE.LinearEncoding;

  const gold = new THREE.MeshStandardMaterial({ color: 0xdca02c, metalness: 1, roughness: .26, roughnessMap: brushed }),
        polish = new THREE.MeshStandardMaterial({ color: 0xf2bc42, metalness: 1, roughness: .1 }),
        black = new THREE.MeshPhysicalMaterial({ color: 0x15110d, metalness: .35, roughness: .24, clearcoat: 1, clearcoatRoughness: .08 }),
        graphite = new THREE.MeshStandardMaterial({ color: 0x3a342c, metalness: .95, roughness: .34 }),
        stone = new THREE.MeshStandardMaterial({ color: 0x2a231b, metalness: .5, roughness: .45, flatShading: true });

  // colours above are written as seen on screen; the renderer works in linear space
  [gold, polish, black, graphite, stone].forEach(m => m.color.convertSRGBToLinear());
  black.envMapIntensity = .55; stone.envMapIntensity = .4;

  const add = (g, geo, mat, x=0, y=0, z=0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); g.add(m); return m; };
  const group = (parent, x=0, y=0, z=0) => { const g = new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g; };
  const box = (w,h,d) => new THREE.BoxGeometry(w,h,d), cyl = (a,b,h,n=seg) => new THREE.CylinderGeometry(a,b,h,n),
        ring = (r,t,n=seg) => new THREE.TorusGeometry(r,t,low?12:20,n), ball = r => new THREE.SphereGeometry(r, seg, seg/2);
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new V(...p)), seg);
  const extrude = (shape, depth=.4, bevel=.08) => new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: low?3:5, curveSegments: 32 });
  const poly = pts => new THREE.Shape(pts.map(p => new V(...p)));
  const rounded = (w,h,r) => { const s = new THREE.Shape(), x = -w/2, y = -h/2;
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; };

  const shadowTex = tex(128,128,(g) => { const r = g.createRadialGradient(64,64,4,64,64,62); r.addColorStop(0,"rgba(0,0,0,.85)"); r.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0,0,128,128); });
  const shadow = (g, s, y) => { const m = add(g, new THREE.PlaneGeometry(s,s), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, y, 0); m.rotation.x = -PI/2; return m; };

  /* glowing orbit ring with a bright spark travelling on it */
  const orbit = (g, r, tiltX, tiltZ, y, speed) => {
    const o = group(g, 0, y, 0); o.rotation.set(tiltX, 0, tiltZ);
    const glow = op => new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    add(o, ring(r,.014), glow(.95)); add(o, ring(r,.06), glow(.14));
    const spin = group(o);
    add(spin, new THREE.SphereGeometry(.06,12,12), new THREE.MeshBasicMaterial({ color: 0xfff1b0 }), r);
    add(spin, new THREE.SphereGeometry(.2,12,12), glow(.3), r);
    return t => { spin.rotation.z = t*speed; };
  };
  const rock = (g, r, y) => { const geo = new THREE.IcosahedronGeometry(r, 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), k = 1 + .13*Math.sin(x*3.1+z*2.3)*Math.cos(yy*4.7+x);
      p.setXYZ(i, x*k, Math.max(-.5, Math.min(.3, yy*.42))*k, z*k); }
    geo.computeVertexNormals(); add(g, geo, stone, 0, y, 0); };
  const podium = (g, r, y) => { add(g, cyl(r, r*1.04, .5), black, 0, y, 0); add(g, ring(r,.035), polish, 0, y+.25, 0).rotation.x = PI/2;
    add(g, ring(r*1.04,.035), polish, 0, y-.25, 0).rotation.x = PI/2; };

  const logoParts = (g, mat) => {
    const d = new THREE.Shape(); d.moveTo(-1.6,2); d.lineTo(0,2); d.absarc(0,0,2,PI/2,-PI/2,true); d.lineTo(-1.6,-2); d.lineTo(-1.6,-1.3); d.lineTo(0,-1.3); d.absarc(0,0,1.3,-PI/2,PI/2,false); d.lineTo(-1.6,1.3);
    add(g, extrude(d,.55,.1), mat, 0,0,-.3);
    add(g, extrude(poly([[-2.4,-1],[-.3,.5],[-1,.9],[1,1],[.6,-.9],[.2,-.2],[-1.9,-1.7]]),.45,.08), mat, 0,0,.2);
  };
  /* aluminium laptop: unibody deck, separate keys, trackpad, hinge, thin bezel and a glass screen */
  const alu = new THREE.MeshStandardMaterial({ color: 0xc3c8cf, metalness: 1, roughness: .32, roughnessMap: brushed }),
        aluDark = new THREE.MeshStandardMaterial({ color: 0x80868e, metalness: 1, roughness: .42 }),
        keycap = new THREE.MeshStandardMaterial({ color: 0x0e0f11, metalness: .2, roughness: .55 }),
        bezel = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: .3, roughness: .2 });
  [alu, aluDark, keycap, bezel].forEach(m => m.color.convertSRGBToLinear());
  // the laptop reflects a neutral studio, so the metal reads as silver rather than gold
  const neutral = new THREE.Scene(); neutral.background = new THREE.Color(0x0a0b0d);
  [[0,9,3,16,8,0xe8eef6],[-9,1,3,5,12,0x9aa4b0],[9,2,2,3,12,0xffffff],[0,2,10,14,5,0x6b727c],[0,-9,0,14,14,0x2a2d31]].forEach(([x,y,z,w,h,c]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), side: 2 })); m.position.set(x,y,z); m.lookAt(0,0,0); neutral.add(m); });
  const pm3 = new THREE.PMREMGenerator(R), silverEnv = pm3.fromScene(neutral, .03).texture; pm3.dispose();
  [alu, aluDark, keycap, bezel].forEach(m => m.envMap = silverEnv);
  alu.envMapIntensity = 1.25;
  const flat = (w,h,r,d,bevel) => { const geo = new THREE.ExtrudeGeometry(rounded(w,h,r), { depth: d, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12 }); geo.translate(0,0,-d/2); return geo; };
  const lay = m => { m.rotation.x = -PI/2; return m; };
  const laptop = (g, screenTex) => {
    const L = group(g);
    lay(add(L, flat(4.6,3.1,.24,.1,.035), alu));                                   // deck, top face at y = .085
    lay(add(L, flat(4.12,1.5,.08,.006,.004), aluDark, 0,.087,-.47));               // keyboard well
    const rows = [[1,1,1,1,1,1,1,1,1,1,1,1,1.6],[1.5,1,1,1,1,1,1,1,1,1,1,1.1],[1.8,1,1,1,1,1,1,1,1,1,1.8],[2.3,1,1,1,1,1,1,1,1,2.3],[1.2,1.2,1.2,5.4,1.2,1.2,1.2]];
    const key = flat(1,1,.16,.035,.012), keys = new THREE.InstancedMesh(key, keycap, rows.reduce((n,r) => n + r.length, 0)), o = new THREE.Object3D();
    let n = 0;
    rows.forEach((row,r) => { const unit = 4 / row.reduce((a,b) => a+b, 0); let x = -2;
      row.forEach(w => { o.position.set(x + w*unit/2, .112, -1.07 + r*.285); o.rotation.set(-PI/2,0,0); o.scale.set(w*unit-.05, .23, 1); o.updateMatrix(); keys.setMatrixAt(n++, o.matrix); x += w*unit; }); });
    L.add(keys);
    lay(add(L, flat(1.7,.92,.09,.008,.006), aluDark, 0,.088,.93));                 // trackpad
    lay(add(L, flat(1.66,.88,.08,.008,.006), alu, 0,.092,.93));
    [-.9,-.62,-.34].forEach(z => add(L, box(.02,.05,.17), bezel, -2.335,0,z));      // ports
    const hinge = add(L, cyl(.07,.07,3.5,24), aluDark, 0,.09,-1.5); hinge.rotation.z = PI/2;

    const lid = group(L, 0,.14,-1.52);                                             // pivots on the hinge
    add(lid, flat(4.6,2.98,.2,.07,.022), alu, 0,1.5,-.035);
    add(lid, flat(4.5,2.88,.16,.012,.006), bezel, 0,1.5,.032);
    add(lid, new THREE.PlaneGeometry(4.34,2.7), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0,1.51,.047);
    const glass = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0, roughness: .04, envMap: silverEnv, envMapIntensity: .7, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    add(lid, new THREE.PlaneGeometry(4.34,2.7), glass, 0,1.51,.05);
    add(lid, new THREE.CircleGeometry(.025,16), aluDark, 0,2.9,.052);              // camera
    const mark = group(lid, 0,1.5,-.1); mark.scale.setScalar(.14); mark.rotation.y = PI; logoParts(mark, polish);
    lid.rotation.x = -.24;
    const spill = add(L, new THREE.PlaneGeometry(4.2,1.7), new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false }), 0,.14,-.55);
    spill.rotation.x = -PI/2;
    L.userData.lid = lid;
    return L;
  };

  /* ---------- the models: each returns an update(t) that keeps it moving ---------- */
  const build = {
    king(g) {
      rock(g, 2.5, -2.45); const k = group(g, 0, -2.05, 0); shadow(g, 3.2, -2.02);
      add(k, lathe([[0,0],[1.05,0],[1.1,.14],[1.02,.28],[.82,.36],[.86,.5],[.62,.62],[.46,1.1],[.36,1.9],[.32,2.45],[.62,2.6],[.64,2.7],[.4,2.8],[.56,2.9],[.56,2.98],[.36,3.06],[.42,3.3],[.58,3.72],[0,3.72]]), black);
      [[1.08,.14],[.84,.44],[.63,2.66],[.56,2.94]].forEach(([r,y]) => add(k, ring(r,.04), polish, 0,y,0).rotation.x = PI/2);
      add(k, lathe([[0,3.72],[.6,3.72],[.62,3.8],[.52,3.85],[.66,4.18],[.5,4.16],[.3,4.28],[0,4.32]]), gold);
      for (let i = 0; i < 8; i++) { const a = i*PI/4; add(k, new THREE.SphereGeometry(.075,16,16), polish, Math.cos(a)*.66, 4.21, Math.sin(a)*.66); }
      add(k, box(.14,.62,.14), polish, 0,4.55,0); add(k, box(.44,.14,.14), polish, 0,4.62,0);
      const sats = group(g);
      const coin = group(sats, 2.6, .4, 0); [[.5,polish],[.33,black],[.17,polish]].forEach(([r,m],i) => add(coin, cyl(r,r,.1+i*.05), m).rotation.x = PI/2);
      const chart = group(sats, -2.6, .1, 0); [.4,.65,.95].forEach((h,i) => add(chart, box(.22,h,.22), gold, i*.32-.32, h/2, 0));
      const o1 = orbit(g, 2.75, 1.38, .16, -1, .9), o2 = orbit(g, 2.1, 1.7, -.35, .2, -.7);
      return t => {
        const c = (t % 6) / 6, hop = c < .3 ? Math.sin(c/.3*PI) : 0;      // lifts and sets down like a move
        k.position.y = -2.05 + hop*.45; k.rotation.z = Math.sin(t*1.1)*.035 + hop*.07; k.rotation.y = t*.5;
        sats.rotation.y = Math.sin(t*.45)*.5; coin.rotation.y = t*1.4; coin.position.y = .4 + Math.sin(t*1.3)*.25; chart.position.y = .1 + Math.cos(t*1.1)*.25;
        o1(t); o2(t);
      };
    },
    web(g) {
      const scr = tex(1024,1280,(c) => {
        const gold = c.createLinearGradient(0,0,700,0); gold.addColorStop(0,"#b97f1c"); gold.addColorStop(.5,"#ffe08a"); gold.addColorStop(1,"#c88f26");
        const bar = (x,y,w,h,f,r=8) => { c.fillStyle = f; c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.fill(); };
        const text = (t,x,y,size,f,weight=600) => { c.fillStyle = f; c.font = weight+" "+size+"px Manrope, system-ui, sans-serif"; c.fillText(t,x,y); };
        c.fillStyle = "#0e0c0a"; c.fillRect(0,0,1024,1280);
        for (let y = 0; y < 1280; y += 640) {
          bar(0,y,1024,64,"#1b1713",0); text("devyxino",36,y+43,30,"#fff",700); ["Services","Process","Work"].forEach((t,i) => text(t,600+i*130,y+41,22,"#bdb6aa",400)); 
          text("Grow your brand",48,y+168,62,"#fff",700); text("beyond limits",48,y+238,62,gold,700);
          bar(48,y+270,420,12,"#6f685d"); bar(48,y+296,340,12,"#6f685d"); bar(48,y+338,210,58,gold,29); text("Get a quote",92,y+376,22,"#1a1204");
          bar(600,y+104,376,300,"#1a1612",18); [70,110,150,200,250].forEach((h,i) => bar(636+i*66,y+372-h,40,h,gold,6));
          scene3d.labels.forEach((t,i) => { bar(48+i*240,y+450,216,150,"#1d1914",14); bar(72+i*240,y+478,42,42,gold,21); text(t,72+i*240,y+570,24,"#eee"); });
        }
      });
      scr.wrapT = THREE.RepeatWrapping; scr.repeat.y = .5;
      const P = group(g, 0,-.55,0), L = laptop(P, scr); P.scale.setScalar(1.08); shadow(g, 7, -1.5); const o = orbit(g, 3.3, 1.45, .12, -.6, 1);
      return t => { scr.offset.y = -t*.05; P.position.y = -.55 + Math.sin(t*1.1)*.1; L.rotation.set(.2, -.45 + Math.sin(t*.45)*.4, 0); L.userData.lid.rotation.x = -.24 + Math.sin(t*.7)*.07; o(t); };
    },
    marketing(g) {
      podium(g, 2.7, -2.2);
      const bars = [1,1.6,2.3,3.1,3.9].map((h,i) => { const b = add(g, extrude(rounded(.46,.46,.1), h, .06), gold); b.rotation.x = -PI/2; b.userData.h = h; b.position.set((i-2)*.82, -1.9, 0); return b; });
      const curve = new THREE.CatmullRomCurve3([[-2.3,-.3,.6],[-1,.6,.6],[0,.5,.6],[1.1,1.7,.6],[2.1,2.5,.6]].map(p => new THREE.Vector3(...p)));
      const arrow = group(g); add(arrow, new THREE.TubeGeometry(curve, 60, .08, 12), polish);
      const tip = add(arrow, new THREE.ConeGeometry(.26,.6,24), polish, 2.3,2.68,.6); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), curve.getTangent(1));
      return t => { bars.forEach((b,i) => b.scale.z = .82 + .18*Math.sin(t*2 - i*.7)); arrow.position.y = Math.sin(t*1.5)*.18; g.rotation.y = Math.sin(t*.45)*.55; };
    },
    video(g) {
      const P = group(g);
      add(P, ring(2.05,.24), gold); add(P, ring(1.72,.05), polish, 0,0,.18); add(P, cyl(1.9,1.9,.34), black).rotation.x = PI/2;
      add(P, extrude(poly([[-.6,-.95],[1.05,0],[-.6,.95]]),.3,.12), polish, -.05,0,.22);
      const waves = [0,1].map(() => add(g, ring(2.3,.02), new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
      const o = orbit(g, 3, 1.3, -.25, 0, 1.2);
      return t => { P.rotation.y = Math.sin(t*.7)*.7; P.scale.setScalar(1 + .04*Math.sin(t*3));
        waves.forEach((w,i) => { const c = (t*.5 + i*.5) % 1; w.scale.setScalar(1 + c*.45); w.material.opacity = .8*(1-c); }); o(t); };
    },
    design(g) {
      const N = group(g); N.rotation.z = -.55;
      const s = new THREE.Shape(); s.moveTo(0,-2.7); s.bezierCurveTo(.5,-1.5,1.4,-.7,1.25,.3); s.lineTo(.85,1.3); s.lineTo(-.85,1.3); s.lineTo(-1.25,.3); s.bezierCurveTo(-1.4,-.7,-.5,-1.5,0,-2.7);
      add(N, extrude(s,.3,.1), gold, 0,0,-.15); add(N, cyl(.22,.22,.1), black, 0,-.35,.27).rotation.x = PI/2; add(N, ring(.25,.04), polish, 0,-.35,.3);
      add(N, box(.06,1.9,.06), black, 0,-1.55,.27); add(N, lathe([[0,1.3],[.95,1.3],[.98,1.5],[.82,1.6],[.82,2.7],[.9,2.8],[0,2.85]]), black);
      [1.45,1.65,2.68].forEach(y => add(N, ring(y<1.5?.98:.84,.05), polish, 0,y,0).rotation.x = PI/2);
      const o = orbit(g, 3, 1.4, .2, -.6, .8);
      return t => { N.rotation.y = Math.sin(t*.8)*.9; N.rotation.z = -.55 + Math.sin(t*1.6)*.1; N.position.y = Math.sin(t*1.3)*.18; o(t); };
    },
    process(g) {
      const scr = tex(512,320,(c) => { c.fillStyle = "#0b0907"; c.fillRect(0,0,512,320); const gr = c.createLinearGradient(160,60,360,260); gr.addColorStop(0,"#fff0a8"); gr.addColorStop(.5,"#d99f2b"); gr.addColorStop(1,"#8a5a10");
        c.strokeStyle = gr; c.lineWidth = 30; c.translate(186,90); c.scale(3.6,3.6); c.lineWidth = 6; scene3d.logo.forEach(d => c.stroke(new Path2D(d))); });
      const map = tex(512,256,(c) => { c.fillStyle = "#0d0a07"; c.fillRect(0,0,512,256); c.fillStyle = "#e6ac34";
        for (let y = 20; y < 240; y += 6) for (let x = 0; x < 512; x += 6) if (Math.sin(x*.049+y*.031)+Math.sin(x*.0245-y*.07)+Math.sin(y*.05)>.7) c.fillRect(x,y,3,3); });
      const globe = add(g, ball(1.75), new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .45, metalness: .5, roughness: .4 }), -1.6,1.6,-4.2);
      const P = group(g, 0,-.7,0), L = laptop(P, scr); rock(g, 2.7, -1.95);
      const o1 = orbit(g, 3.2, 1.45, -.1, -1, 1.1), o2 = orbit(g, 3.5, 1.52, .1, -1.3, -.8);
      return t => { globe.rotation.y = t*.3; L.rotation.set(.2, .5 + Math.sin(t*.5)*.35, 0); P.position.y = -.7 + Math.sin(t*1.1)*.08; L.userData.lid.rotation.x = -.24 + Math.sin(t*.6)*.06; o1(t); o2(t); };
    },
    logo(g) {
      const L = group(g, 0,.2,0); logoParts(L, gold); podium(g, 2, -2.55); shadow(g, 4, -2.29);
      const o1 = orbit(g, 3, 1.2, .35, .1, 1.3), o2 = orbit(g, 3.2, 1.85, -.35, .1, -1);
      return t => { L.rotation.y = Math.sin(t*.8)*.5; L.position.y = .2 + Math.sin(t*1.4)*.14; o1(t); o2(t); };
    },
    target(g) {
      podium(g, 2.2, -2.75); podium(g, 1.55, -2.28);
      const B = group(g, 0,.2,0);
      add(B, cyl(.2,.34,1), gold, 0,-2.3,0);
      [[2.2,.36,black],[1.8,.42,gold],[1.38,.48,black],[.96,.54,gold],[.52,.6,black],[.2,.68,polish]].forEach(([r,d,m]) => add(B, cyl(r,r,d), m).rotation.x = PI/2);
      [.18,-.18].forEach(z => add(B, ring(2.22,.09), polish, 0,0,z));
      const A = group(B); A.rotation.set(-.42,.62,0);
      add(A, cyl(.055,.055,2.3,16), polish, 0,0,1.45).rotation.x = PI/2;
      add(A, new THREE.ConeGeometry(.12,.35,16), polish, 0,0,.4).rotation.x = -PI/2;
      for (let i = 0; i < 4; i++) { const f = group(A, 0,0,2.45); f.rotation.z = i*PI/2;
        add(f, extrude(poly([[0,-.35],[.34,0],[.34,.45],[0,.2]]),.03,.01), gold).rotation.set(PI/2,0,0); }
      const o = orbit(g, 3.1, 1.36, .14, -.5, 1);
      return t => { B.rotation.y = t*.75; o(t); };   // board turns on its base
    }
  };

  const models = {};
  const make = name => {
    const S = new THREE.Scene(); S.environment = envMap;
    const key = new THREE.DirectionalLight(0xfff0cc, .8); key.position.set(4,6,7); S.add(key);
    const rim = new THREE.DirectionalLight(0xffa010, 1.1); rim.position.set(-6,2,-4); S.add(rim);
    const g = new THREE.Group(); S.add(g);
    const tilt = new THREE.Group(); S.add(tilt); tilt.add(g);
    const C = new THREE.PerspectiveCamera(30, 1, .1, 60); C.position.set(0, 2.2, 14.5); C.lookAt(0, -.1, 0);
    return (models[name] = { S, C, tilt, update: build[name](g) });
  };
  let px = 0, py = 0;
  const draw = (name, t) => {
    const m = models[name] || make(name);
    m.update(t); m.tilt.rotation.set(py*.18, px*.4, 0); R.render(m.S, m.C);
  };

  const slots = [...document.querySelectorAll("[data-3d]")].map(el => {
    const cv = document.createElement("canvas"); cv.width = cv.height = PX; el.append(cv);
    return { el, name: el.dataset["3d"], ctx: cv.getContext("2d"), visible: false };
  });
  let raf = 0, last = 0, slow = 0, dead = false;
  const stop = reason => { device.no3d(reason); dead = true; cancelAnimationFrame(raf); raf = 0; slots.forEach(s => s.el.classList.remove("live")); };
  const paint = (s, t) => { draw(s.name, t); s.ctx.clearRect(0,0,PX,PX); s.ctx.drawImage(R.domElement, 0, 0); if (!s.el.classList.contains("live")) { s.el.classList.add("live"); if (s.el.closest(".hero")) document.dispatchEvent(new Event("hero3d")); } };
  const loop = ms => {
    raf = requestAnimationFrame(loop);
    if (ms - last < (low ? 32 : 15)) return;
    const gap = ms - last; last = ms;
    // a device that cannot keep up gets the still images back
    slow = gap > 110 && gap < 1000 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40) return stop("frames too slow on this device");
    slots.forEach(s => s.visible && paint(s, ms/1000));
  };
  const run = () => {
    const on = !dead && !document.hidden && slots.some(s => s.visible);
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const io = new IntersectionObserver(es => { es.forEach(e => slots.find(s => s.el === e.target).visible = e.isIntersecting); run(); }, { rootMargin: "60px" });
  slots.forEach(s => io.observe(s.el));
  document.addEventListener("visibilitychange", run);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { px = e.clientX/innerWidth - .5; py = e.clientY/innerHeight - .5; } }, { passive: true });
  R.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); stop("graphics context lost"); });
  window.devyx3d = { snap: (name, t) => { draw(name, t); return R.domElement.toDataURL("image/png"); } };
})();
