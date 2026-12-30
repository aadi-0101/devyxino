/* Device checks, written once. Inline in <head>, so every script can rely on it. */
window.device = {
  small: matchMedia("(pointer: coarse)").matches || innerWidth <= {{bp}},
  calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
  off3d: false,
  get softGPU() {                          // true when there is no real graphics hardware
    if (this.gpu === undefined) {
      const c = document.createElement("canvas");
      const fast = c.getContext("webgl", { failIfMajorPerformanceCaveat: true });
      const gl = fast || document.createElement("canvas").getContext("webgl");
      const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
      this.gpu = !fast || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    return this.gpu;
  },
  no3d(reason, err) {                      // the one way to say "3D will not show", so the intro stops waiting
    this.off3d = true;
    console.warn("3D off: " + reason, err || "");
    document.dispatchEvent(new Event("hero3d"));
  }
};
