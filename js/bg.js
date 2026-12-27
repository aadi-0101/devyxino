/* Background: drifting smoke (time) + glowing light waves (driven by scroll). Plain WebGL, no library. */
(() => {
  const cv = document.getElementById("bg");
  const opts = { alpha: false, antialias: false, powerPreference: "low-power" };
  let gl = cv.getContext("webgl", { ...opts, failIfMajorPerformanceCaveat: true });
  // no graphics hardware: animating on the CPU freezes the page, so draw one still frame instead
  const slow = !gl;
  if (!gl) gl = cv.getContext("webgl", opts);
  if (!gl) return;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  window.softGPU = slow || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const low = matchMedia("(pointer: coarse)").matches || innerWidth <= 900;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const fs = `precision mediump float;uniform vec2 r;uniform float t,s;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<${low ? 3 : 5};i++){v+=a*n(p);p=p*2.03+17.;a*=.5;}return v;}
  void main(){
    vec2 u=gl_FragCoord.xy/r;float x=u.x*r.x/r.y;
    vec2 p=vec2(x,u.y)*2.2;
    float w=fbm(p+vec2(t*.05,-t*.09));
    float sm=fbm(p*1.3+w*1.8+vec2(-t*.04,-t*.11));
    vec3 c=vec3(.031,.024,.018);
    c+=vec3(.27,.18,.07)*smoothstep(.34,.92,sm)*(1.15-u.y*.6);
    for(int i=0;i<4;i++){
      float k=float(i);
      float y=.27+.045*k+.11*sin(x*(1.7+k*.28)+s*(1.5+k*.35)+k*1.9)+.05*sin(x*3.9-s*2.2+k)+.13*sin(s*.9+k*.35);
      float d=abs(u.y-y);
      float beam=.55+.45*sin(x*2.3-s*3.+k*2.);
      c+=vec3(1.,.72,.24)*(.00115/(d+.0018)+.06*exp(-d*24.))*beam*(1.-k*.17);
    }
    gl_FragColor=vec4(c,1.);
  }`;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), ur = U("r"), ut = U("t"), us = U("s");
  const size = () => {
    const k = low ? .4 : .6;
    cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k);
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(ur, cv.width, cv.height);
  };
  let s = scrollY / innerHeight, last = 0;
  const draw = ms => { gl.uniform1f(ut, calm ? 3 : ms / 1000); gl.uniform1f(us, calm ? 0 : s); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = ms => {
    requestAnimationFrame(loop);
    if (ms - last < (low ? 48 : 32)) return;
    last = ms; s += (scrollY / innerHeight - s) * .18; draw(ms);
  };
  size(); draw(0); cv.classList.add("on");
  addEventListener("resize", () => { size(); draw(last); });
  if (!calm && !window.softGPU) requestAnimationFrame(loop);
})();
