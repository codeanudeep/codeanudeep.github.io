// Window light falling across the page: soft diagonal bands that drift slowly
// and lean a little with the pointer.

const FRAG = `
precision highp float;
uniform vec2 size;
uniform float time, open, lean;
float band(float t, float a, float b, float s) { return smoothstep(a - s, a + s, t) * (1. - smoothstep(b - s, b + s, t)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 p = vec2(gl_FragCoord.x / size.x * 1.6, 1. - gl_FragCoord.y / size.y);
  float t = p.x - p.y * .92 + sin(p.y * 2.4 + time * .07) * .018;
  t += sin(time * .11) * .035 + lean * .05 + (1. - open) * .9;
  float main_ = band(t, .40, 1.27, .17);
  float side = band(t, -.24, .13, .15) * .5;
  float glow = 1. - .28 * length(p - vec2(1.02, .42));
  float l = (main_ + side) * glow * mix(.25, 1., open);
  vec3 c = mix(vec3(.077, .073, .060), vec3(.247, .243, .217), l);
  c += (hash(gl_FragCoord.xy) - .5) * .011;
  gl_FragColor = vec4(c, 1.);
}`

export function createLight(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, 'a')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const u = Object.fromEntries(['size', 'time', 'open', 'lean'].map((n) => [n, gl.getUniformLocation(program, n)]))

  return {
    open: 0,
    lean: 0,
    resize() {
      canvas.width = innerWidth
      canvas.height = innerHeight
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.size, canvas.width, canvas.height)
    },
    draw(time) {
      gl.uniform1f(u.time, time)
      gl.uniform1f(u.open, this.open)
      gl.uniform1f(u.lean, this.lean)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
