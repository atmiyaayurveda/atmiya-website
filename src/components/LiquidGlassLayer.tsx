import React, { useEffect, useRef } from 'react';

const BG_IMAGE_URL = '/assets/aistudio/Premium_Plum_Hexagon_Botanical_Background_db7b82be.png';

const CFG = {
  ior: 1.45,
  thickness: 28,
  bevel: 0.9,
  dispersion: 0.35,
  frost: 0.04,
  caustic: 0.6,
  lensZoom: 1.12,
  tint: '#3D132B',
  tintDensity: 0.08,
  edgeBorder: 0.35,
  cardVeil: 0.18,
  specular: 0.55,
  fresnel: 0.22,
  lightAzimuth: 225,
  lightElevation: 55,
  liquidMotion: 0.45,
  lightMode: 0,
};

const VS =
  'attribute vec2 p;uniform vec4 r;varying vec2 v;void main(){v=p;vec2 s=r.xy+p*r.zw;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);}';

const FS = `precision highp float;varying vec2 v;uniform sampler2D bg;uniform vec4 r;uniform vec2 sz;
uniform float ior,thk,bev,dsp,frs,cst,zoom,td,spc,fres,lm,lightM,eb,mr,va,cr;uniform vec3 tint,ld;uniform float tp;
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/max(k,.0005);return max(a,b)+h*h*k*.25;}
float sd(vec2 p,vec2 b,float rd){vec2 q=abs(p)-b+rd;return min(max(q.x,q.y),0.)+length(max(q,0.))-rd;}
float sdS(vec2 p,vec2 b,float rd,float k){vec2 q=abs(p)-b+rd;return min(smax(q.x,q.y,k),0.)+length(max(q,0.))-rd;}
vec3 samp(vec2 uv,float b){vec2 u=clamp(uv,.002,.998);if(b<.0005)return texture2D(bg,u).rgb;float o=b*.78;
  return texture2D(bg,clamp(uv+vec2(o,o),.002,.998)).rgb*.25+texture2D(bg,clamp(uv+vec2(-o,o),.002,.998)).rgb*.25
  +texture2D(bg,clamp(uv+vec2(o,-o),.002,.998)).rgb*.25+texture2D(bg,clamp(uv+vec2(-o,-o),.002,.998)).rgb*.25;}
vec3 sampD(vec2 uv,float b){vec2 u=clamp(uv,.002,.998);if(b<.0005)return texture2D(bg,u).rgb;float o=b*.85;
  return (texture2D(bg,clamp(uv+vec2(0.,o),.002,.998)).rgb+texture2D(bg,clamp(uv+vec2(o*.866,-o*.5),.002,.998)).rgb
  +texture2D(bg,clamp(uv+vec2(-o*.866,-o*.5),.002,.998)).rgb)*.3333333;}
void main(){float a=sz.x/max(sz.y,1.);vec2 p=(v-.5)*vec2(a,1.),h=vec2(a*.5,.5);float rd=min(cr,a*.46);
  float isD=(tp>.5&&tp<1.5)?1.:0.;float ins=isD>.5?mix(.01,.03,clamp(lm*.45,0.,1.)):.01;vec2 hb=h-ins;
  float d=sd(p,hb,rd);float al=1.-smoothstep(-.009,.009,d);if(al<=.001)discard;
  float minD=min(sz.x,sz.y),bw=mix(5.,min(26.,minD*.44),bev)/max(sz.y,1.),ed=clamp(-d/max(bw,.02),0.,1.);
  vec2 bu=r.xy+v*r.zw;float br=frs*.013,thS=thk/16.;
  if(ed>=.995&&isD<.5){vec3 col=samp(bu,br);float op=.18*td;if(op>.001)col=col*exp(-(1.-tint)*op*2.8)+tint*(op*.22);
    if(va>.001)col=mix(col,lightM>.5?mix(vec3(.96),tint,.14):mix(vec3(.16,.04,.11),tint,.22),va);
    gl_FragColor=vec4(clamp(col,0.,1.)*al,al);return;}
  float sk=max(rd*0.720,bw*.9),e=.004,d0=sdS(p,hb,rd,sk);
  vec2 g=vec2(sdS(p+vec2(e,0.),hb,rd,sk)-d0,sdS(p+vec2(0.,e),hb,rd,sk)-d0);float gl2=length(g);g=gl2>.0001?(g/gl2):vec2(0.);
  float sl=pow(1.-ed,1.2)*(1.-smoothstep(.65,1.,ed))*.94;vec3 N=normalize(vec3(g*sl,sqrt(max(.08,1.-sl*sl)))),V=vec3(0.,0.,1.);
  bu-=(v-.5)*r.zw*(clamp((zoom-1.)*.24,0.,.16)*(1.-ed*.35));vec3 col;float dp=dsp*.055,rs=.068*thS;
  if(dp<.001||(ed>.82&&isD<.5)){col=samp(bu+refract(-V,N,1./max(1.01,ior)).xy*rs,br);}else{
    col.r=sampD(bu+refract(-V,N,1./max(1.01,ior-dp)).xy*rs,br).r;
    col.g=sampD(bu+refract(-V,N,1./max(1.01,ior)).xy*rs,br).g;
    col.b=sampD(bu+refract(-V,N,1./max(1.01,ior+dp)).xy*rs,br).b;}
  float op=mix(.18,1.,pow(1.-ed,1.45))*td;if(op>.001)col=col*exp(-(1.-tint)*op*2.8)+tint*(op*.22);
  if(va>.001)col=mix(col,lightM>.5?mix(vec3(.96),tint,.14):mix(vec3(.16,.04,.11),tint,.22),va);
  if(lightM>.5)col-=(1.-smoothstep(0.,.24,ed))*.07;
  vec3 L=normalize(ld),H=normalize(L+V);float es=max(spc,mr*.55),ef=max(fres,mr),rm=smoothstep(.09,0.,abs(ed-.045));
  col+=pow(max(dot(N,H),0.),64.)*1.05*es+pow(1.-max(dot(N,V),0.),3.)*ef*.52;
  col+=(lightM>.5?vec3(.16):vec3(1.))*rm*max(eb,mr)*.5;
  col+=pow(max(dot(N,normalize(vec3(-L.xy,.45))),0.),6.)*(1.-ed)*.28*cst*(isD>.5?1.:.4);
  gl_FragColor=vec4(clamp(col,0.,1.)*al,al);}`;

export const LiquidGlassLayer: React.FC = () => {
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const bg = bgRef.current;
    const glCanvas = glRef.current;
    if (!bg || !glCanvas) return;

    const ctx = bg.getContext('2d', { alpha: false });
    if (!ctx) return;

    const isBudget =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory === 'number' &&
        ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 4) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    const reduceMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    };

    const gl =
      !reduceMotion &&
      ((glCanvas.getContext('webgl2', glOpts) as WebGLRenderingContext | null) ||
        (glCanvas.getContext('webgl', glOpts) as WebGLRenderingContext | null));

    let bgDirty = true;
    let disposed = false;

    const bgImg = new Image();
    bgImg.decoding = 'async';
    bgImg.src = BG_IMAGE_URL;

    const drawBg = () => {
      const glRect = glCanvas.getBoundingClientRect();
      const w = glRect.width || document.documentElement.clientWidth || window.innerWidth;
      const h = glRect.height || document.documentElement.clientHeight || window.innerHeight;
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        window.innerWidth < 768 ? 1.5 : isBudget ? 1.0 : 1.25,
      );
      bg.width = Math.max(1, Math.floor(w * dpr));
      bg.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep royal plum base (#2C081E)
      ctx.fillStyle = '#2C081E';
      ctx.fillRect(0, 0, w, h);

      if (bgImg.complete && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
        const iw = bgImg.naturalWidth;
        const ih = bgImg.naturalHeight;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (w - dw) * 0.5;
        const dy = (h - dh) * 0.5;
        ctx.drawImage(bgImg, dx, dy, dw, dh);
      } else {
        // Soft fallback ivory-gold glow along bottom wave while image decodes
        const radIvory = ctx.createRadialGradient(w * 0.28, h * 0.96, 0, w * 0.28, h * 0.96, Math.max(w, h) * 0.45);
        radIvory.addColorStop(0, 'rgba(253, 238, 218, 0.28)');
        radIvory.addColorStop(1, 'rgba(253, 238, 218, 0)');
        ctx.fillStyle = radIvory;
        ctx.fillRect(0, 0, w, h);
      }
    };

    if (!gl) {
      document.body.classList.add('no-webgl');
      const onBgReady = () => drawBg();
      bgImg.addEventListener('load', onBgReady);
      drawBg();
      window.addEventListener('resize', drawBg);
      return () => {
        bgImg.removeEventListener('load', onBgReady);
        window.removeEventListener('resize', drawBg);
        document.body.classList.remove('no-webgl');
      };
    }

    document.body.classList.remove('no-webgl');

    const compileShader = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FS);
    const prog = gl.createProgram();
    if (!prog || !vs || !fs) {
      document.body.classList.add('no-webgl');
      drawBg();
      return;
    }

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW,
    );
    const pl = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(pl);
    gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const U: Record<string, WebGLUniformLocation | null> = {};
    [
      'bg',
      'r',
      'sz',
      'ior',
      'thk',
      'bev',
      'dsp',
      'frs',
      'cst',
      'zoom',
      'td',
      'spc',
      'fres',
      'lm',
      'lightM',
      'eb',
      'mr',
      'va',
      'cr',
      'tint',
      'ld',
      'tp',
    ].forEach((k) => {
      U[k] = gl.getUniformLocation(prog, k);
    });

    const rgb = [0.239, 0.075, 0.169];
    const az = (CFG.lightAzimuth * Math.PI) / 180;
    const el = (CFG.lightElevation * Math.PI) / 180;

    let raf = 0;
    let texW = 0;
    let texH = 0;

    const SURFACE_SELECTOR =
      '[data-lg-surface], .glass-panel, .glass-layer, .glass-input, .glass-btn-secondary';

    const renderFrame = () => {
      raf = 0;
      if (disposed) return;

      const glRect = glCanvas.getBoundingClientRect();
      const vw = glRect.width || document.documentElement.clientWidth || window.innerWidth;
      const vh = glRect.height || document.documentElement.clientHeight || window.innerHeight;
      const dprGl = Math.min(
        window.devicePixelRatio || 1,
        window.innerWidth < 768 ? 1.5 : isBudget ? 1.25 : 1.75,
      );
      const targetW = Math.max(1, Math.floor(vw * dprGl));
      const targetH = Math.max(1, Math.floor(vh * dprGl));
      if (glCanvas.width !== targetW || glCanvas.height !== targetH) {
        glCanvas.width = targetW;
        glCanvas.height = targetH;
        gl.viewport(0, 0, targetW, targetH);
        bgDirty = true;
      }

      if (bgDirty) {
        drawBg();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (texW !== bg.width || texH !== bg.height) {
          texW = bg.width;
          texH = bg.height;
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bg);
        } else {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bg);
        }
        bgDirty = false;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(U.bg, 0);
      gl.uniform1f(U.ior, CFG.ior);
      gl.uniform1f(U.thk, CFG.thickness);
      gl.uniform1f(U.bev, CFG.bevel);
      gl.uniform1f(U.dsp, CFG.dispersion);
      gl.uniform1f(U.frs, CFG.frost);
      gl.uniform1f(U.cst, CFG.caustic);
      gl.uniform1f(U.td, CFG.tintDensity);
      gl.uniform1f(U.spc, CFG.specular);
      gl.uniform1f(U.fres, CFG.fresnel);
      gl.uniform1f(U.lm, CFG.liquidMotion);
      gl.uniform1f(U.lightM, CFG.lightMode);
      gl.uniform1f(U.eb, CFG.edgeBorder);
      gl.uniform3f(U.tint, rgb[0], rgb[1], rgb[2]);
      gl.uniform3f(
        U.ld,
        Math.cos(az) * Math.cos(el),
        Math.sin(az) * Math.cos(el),
        Math.max(0.15, Math.sin(el)),
      );

      const surfaces = document.querySelectorAll<HTMLElement>(SURFACE_SELECTOR);
      surfaces.forEach((s) => {
        if (
          s.closest(
            '[role="dialog"], [role="status"], aside[aria-label="Shopping bag"], aside[aria-label="Mobile navigation"]',
          )
        ) {
          return;
        }
        if (s.style.opacity === '0' || s.style.visibility === 'hidden') return;
        const rect = s.getBoundingClientRect();
        if (
          rect.width < 2 ||
          rect.height < 2 ||
          rect.bottom < 0 ||
          rect.top > vh ||
          rect.right < 0 ||
          rect.left > vw
        ) {
          return;
        }
        const cs = getComputedStyle(s);
        if (cs.visibility === 'hidden' || cs.opacity === '0') return;

        const radPx = parseFloat(cs.borderTopLeftRadius) || 0;
        const cr = Math.min(0.46, Math.max(0.02, radPx / Math.max(rect.height, 1)));

        let veil = 0;
        if (s.dataset.lgVeil !== undefined) {
          veil = Number(s.dataset.lgVeil) * CFG.cardVeil;
        } else if (s.classList.contains('glass-dark')) {
          veil = 1.2 * CFG.cardVeil;
        } else if (s.classList.contains('glass-panel')) {
          veil = 0.85 * CFG.cardVeil;
        } else if (s.classList.contains('glass-input')) {
          veil = 0.75 * CFG.cardVeil;
        } else if (s.classList.contains('glass-layer')) {
          veil = 0.45 * CFG.cardVeil;
        } else if (
          s.classList.contains('lg-nav-chrome') ||
          s.classList.contains('lg-nav-dock')
        ) {
          veil = 0.6 * CFG.cardVeil;
        }

        gl.uniform4f(
          U.r,
          (rect.left - glRect.left) / vw,
          (rect.top - glRect.top) / vh,
          rect.width / vw,
          rect.height / vh,
        );
        gl.uniform2f(U.sz, rect.width, rect.height);
        gl.uniform1f(U.tp, Number(s.dataset.lgSurface || 0));
        gl.uniform1f(U.zoom, Number(s.dataset.lgZoom || 1));
        gl.uniform1f(U.mr, Number(s.dataset.lgRim || 0));
        gl.uniform1f(U.va, veil);
        gl.uniform1f(U.cr, cr);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
    };

    const wake = () => {
      if (!raf && !disposed) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    const resize = () => {
      drawBg();
      bgDirty = true;
      const glRect = glCanvas.getBoundingClientRect();
      const vw = glRect.width || document.documentElement.clientWidth || window.innerWidth;
      const vh = glRect.height || document.documentElement.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, isBudget ? 1.25 : 1.75);
      glCanvas.width = Math.max(1, Math.floor(vw * dpr));
      glCanvas.height = Math.max(1, Math.floor(vh * dpr));
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      wake();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      document.body.classList.add('no-webgl');
    };

    const mo = new MutationObserver(() => wake());
    mo.observe(document.body, { childList: true, subtree: true });

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => wake()) : null;
    ro?.observe(document.body);

    const onBgLoad = () => {
      bgDirty = true;
      wake();
    };
    bgImg.addEventListener('load', onBgLoad);
    glCanvas.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('transitionend', wake, { passive: true });
    window.addEventListener('lg-wake', wake);

    resize();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      bgImg.removeEventListener('load', onBgLoad);
      mo.disconnect();
      ro?.disconnect();
      glCanvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('transitionend', wake);
      window.removeEventListener('lg-wake', wake);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <>
      <canvas id="lg-bg" ref={bgRef} aria-hidden="true" />
      <canvas id="lg-gl" ref={glRef} aria-hidden="true" />
    </>
  );
};
