import { useEffect, useRef } from 'react'

/**
 * Hero backdrop (reference: hoplite.sh): soft bands of brand light seen through tilted, ribbed ("fluted") glass. They
 * rise in on load, then drift slowly. Raw WebGL, no dependency; lazy-loaded by the landing so it never touches the
 * first paint. Runs at most 30 fps, only while on screen and the tab is visible; reduced motion draws one still frame.
 */
const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uRise;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;

float band(float x, float centre, float width) {
  float d = (x - centre) / width;
  return exp(-d * d);
}

void main() {
  vec2 p = gl_FragCoord.xy / uRes;
  vec2 q = vec2((p.x - 0.5) * uRes.x / uRes.y, p.y);
  float a = -0.42;
  vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;

  // Each rib flips and stretches the light behind it, which gives the streaks.
  float strips = 42.0;
  float f = r.x * strips;
  float cell = fract(f) - 0.5;
  float x = (floor(f) + 0.5 - cell * 1.7) / strips;

  float t = uTime * 0.05;
  // Two bands each side of the centre, so the light frames the product rather than hiding behind it.
  float b1 = band(x, -0.78 + 0.06 * sin(t * 1.3), 0.13);
  float b2 = band(x, -0.48 + 0.06 * sin(t * 1.1 + 1.7), 0.1);
  float b3 = band(x, 0.46 + 0.06 * sin(t * 0.9 + 3.1), 0.11);
  float b4 = band(x, 0.76 + 0.06 * sin(t * 1.2 + 4.2), 0.13);
  float w = b1 + b2 + b3 + b4;
  vec3 col = uA * b1 + uB * (b2 + b4) + uC * b3;

  // Brightest at the bottom; the top edge climbs as uRise goes 0 -> 1. Ribs shimmer a little along their length.
  float edge = uRise * 1.1;
  float vert = smoothstep(edge, edge - 0.9, p.y);
  vert *= 0.8 + 0.2 * sin(r.y * 4.0 + t * 3.0 + floor(f) * 0.9);
  vert *= smoothstep(0.0, 0.22, p.y); // fade out at the laptop's base instead of a hard edge
  float spec = pow(1.0 - abs(cell) * 2.0, 6.0) * 0.3 * w;

  float alpha = clamp(w * vert * 1.3, 0.0, 1.0) * 0.9;
  vec3 rgb = min((col * 1.15 + spec) * vert, vec3(alpha));
  gl_FragColor = vec4(rgb, alpha);
}`

/** Resolve a CSS colour (any syntax, e.g. oklch) to linear-ish 0..1 RGB via a 1×1 canvas. */
function toRgb(color: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return [0.3, 0.5, 1]
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

export function FlutedGlow({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!canvas || !gl) return

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null
    }
    const vs = compile(gl.VERTEX_SHADER, VERTEX)
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
    const program = gl.createProgram()
    if (!vs || !fs || !program) return
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const u = (name: string) => gl.getUniformLocation(program, name)
    const uRes = u('uRes')
    const uTime = u('uTime')
    const uRise = u('uRise')

    const setColors = () => {
      const style = getComputedStyle(canvas)
      const primary = toRgb(style.getPropertyValue('--primary'))
      const secondary = toRgb(style.getPropertyValue('--secondary'))
      const violet = primary.map((c, i) => (c + (secondary[i] ?? 0)) / 2)
      gl.uniform3fv(u('uA'), secondary)
      gl.uniform3fv(u('uB'), violet)
      gl.uniform3fv(u('uC'), primary)
    }
    setColors()

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let raf = 0
    let last = 0
    let visible = true
    const draw = (now: number) => {
      const elapsed = now - start
      const rise = still ? 1 : 1 - Math.pow(1 - Math.min(elapsed / 1800, 1), 3)
      gl.uniform1f(uTime, still ? 0 : elapsed / 1000)
      gl.uniform1f(uRise, rise)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const loop = (now: number) => {
      raf = 0
      if (!visible || document.hidden) return
      if (now - last >= 33) {
        last = now
        draw(now)
      }
      raf = requestAnimationFrame(loop)
    }
    const play = () => {
      if (still) draw(performance.now())
      else if (!raf) raf = requestAnimationFrame(loop)
    }

    const sizeObserver = new ResizeObserver(() => {
      resize()
      draw(performance.now())
    })
    sizeObserver.observe(canvas)
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      if (visible) play()
    })
    viewObserver.observe(canvas)
    // The theme toggle swaps the tokens on <html>; re-read the brand colours when it does.
    const themeObserver = new MutationObserver(() => {
      setColors()
      draw(performance.now())
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] })
    document.addEventListener('visibilitychange', play)
    resize()
    play()

    return () => {
      cancelAnimationFrame(raf)
      sizeObserver.disconnect()
      viewObserver.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', play)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return <canvas ref={ref} aria-hidden className={className} />
}
