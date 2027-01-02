// The looks of DayTrail's camera. They run on the phone's graphics chip, so the picture on screen
// already shows what will be saved.

export type FilterName = 'goc' | 'co-dien' | 'trong-treo' | 'hoang-hon' | 'den-trang' | 'xoay' | 'lao-nhanh' | 'mat-ca' | 'guong'
export const filters: { label: string; name: FilterName }[] = [
  { label: 'Gốc', name: 'goc' },
  { label: 'Cổ điển', name: 'co-dien' },
  { label: 'Trong trẻo', name: 'trong-treo' },
  { label: 'Hoàng hôn', name: 'hoang-hon' },
  { label: 'Đen trắng', name: 'den-trang' },
  { label: 'Xoáy', name: 'xoay' },
  { label: 'Lao nhanh', name: 'lao-nhanh' },
  { label: 'Mắt cá', name: 'mat-ca' },
  { label: 'Gương', name: 'guong' },
]

const VERTEX = 'attribute vec2 place;varying vec2 at;void main(){at=place*.5+.5;gl_Position=vec4(place,0.,1.);}'
// `see` reads the camera in a centred square; `p` runs from -1 to 1 in both directions.
const FRAGMENT = `precision highp float;varying vec2 at;uniform sampler2D camera;uniform vec2 crop;uniform float mirror;uniform int look;
vec3 see(vec2 p){p.x*=mirror;p=clamp(p,-1.,1.);return texture2D(camera,vec2(.5+p.x*.5*crop.x,.5-p.y*.5*crop.y)).rgb;}
float grey(vec3 c){return dot(c,vec3(.299,.587,.114));}
float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453)-.5;}
void main(){vec2 p=at*2.-1.;float r=length(p);vec3 c;
if(look==1){c=see(p);c=pow(c,vec3(.95));c=vec3(c.r*1.08+.05,c.g*.98+.03,c.b*.8+.04);c=mix(vec3(grey(c)),c,.82);c*=1.-.28*r*r*.6;c+=grain(at*900.)*.06;}
else if(look==2){c=see(p);c=mix(vec3(grey(c)),c,1.18);c=c*.94+vec3(.055,.07,.085);}
else if(look==3){c=see(p);float g=grey(c);c=mix(c,mix(vec3(.32,.1,.3),vec3(1.,.8,.5),g),.48);c.r*=1.05;}
else if(look==4){float g=grey(see(p));g=smoothstep(.04,.94,g);c=vec3(g)*(1.-.18*r*r)+grain(at*900.)*.05;}
else if(look==5){float a=2.6*pow(max(0.,1.-r/1.05),2.);c=see(mat2(cos(a),-sin(a),sin(a),cos(a))*p);}
else if(look==6){c=vec3(0.);for(int i=0;i<14;i++){float k=1.-float(i)/13.*.2*min(1.,r*1.1);c+=vec3(see(p*k).r,see(p*(k-.012*r)).g,see(p*(k-.024*r)).b);}c/=14.;}
else if(look==7){float k=.62+.38*min(1.,r*r*.62);c=see(p*k)*(1.-smoothstep(1.15,1.5,r)*.5);}
else if(look==8){c=see(vec2(-abs(p.x),p.y));}
else c=see(p);
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`

export type CameraPainter = { draw: (video: HTMLVideoElement, size: number, filter: FilterName, mirrored: boolean) => void }

/** Paints the camera on a canvas. Undefined on a device whose graphics chip cannot do it. */
export function createPainter(canvas: HTMLCanvasElement): CameraPainter | undefined {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true })
  if (!gl) return undefined
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return undefined
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const place = gl.getAttribLocation(program, 'place')
  gl.enableVertexAttribArray(place)
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
  const [crop, mirror, look] = ['crop', 'mirror', 'look'].map((name) => gl.getUniformLocation(program, name))

  return {
    draw(video, size, filter, mirrored) {
      const { videoHeight: height, videoWidth: width } = video
      if (!width || !height || gl.isContextLost()) return
      if (canvas.width !== size) canvas.width = canvas.height = size
      gl.viewport(0, 0, size, size)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video)
      const side = Math.min(width, height)
      gl.uniform2f(crop, side / width, side / height)
      gl.uniform1f(mirror, mirrored ? -1 : 1)
      gl.uniform1i(look, filters.findIndex((item) => item.name === filter))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
  }
}

/** The orange clock of an old film camera, drawn the same on screen and in the photo. */
export const stampText = (now: Date) => `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')} ${now.getHours() < 12 ? 'SA' : 'CH'}`
export function paintStamp(context: CanvasRenderingContext2D, size: number, text: string) {
  context.font = `700 ${Math.round(size * .052)}px "Courier New", monospace`
  context.textAlign = 'center'
  context.fillStyle = '#ff7a2f'
  context.shadowBlur = size * .012
  context.shadowColor = 'rgba(255, 90, 20, .8)'
  context.fillText(text, size / 2, size * .81)
}
