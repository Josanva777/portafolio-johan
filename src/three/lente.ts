// La lente: un rastro líquido que sigue al cursor y decide, píxel a píxel, si se ve la superficie o el interior.
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RedFormat,
  RGBFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  UnsignedByteType,
  UnsignedInt101111Type,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { RUIDO } from "./glsl";

const VERTICE = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const RASTRO = /* glsl */ `
  uniform sampler2D tPrevio;
  uniform vec2 uDesde, uHasta, uPaso;
  uniform float uAspecto, uRadio, uFuerza, uDecae;
  varying vec2 vUv;
  void main() {
    vec2 a = (uHasta - uDesde) * vec2(uAspecto, 1.), p = (vUv - uDesde) * vec2(uAspecto, 1.);
    float h = clamp(dot(p, a) / max(dot(a, a), 1e-6), 0., 1.);
    float pincel = 1. - smoothstep(0., 1.6, length(p - a * h) / uRadio);
    float previo = texture2D(tPrevio, vUv).r * .5;
    previo += texture2D(tPrevio, vUv + uPaso * vec2(1., 0.)).r * .125 + texture2D(tPrevio, vUv - uPaso * vec2(1., 0.)).r * .125;
    previo += texture2D(tPrevio, vUv + uPaso * vec2(0., 1.)).r * .125 + texture2D(tPrevio, vUv - uPaso * vec2(0., 1.)).r * .125;
    gl_FragColor = vec4(max(previo * uDecae - .002, pincel * uFuerza), 0., 0., 1.);
  }`;

const COMPUESTO = /* glsl */ `
  uniform sampler2D tSuperficie, tInterior, tRastro;
  uniform vec2 uResolucion, uFoco;
  uniform float uTiempo, uAbrir;
  varying vec2 vUv;
  ${RUIDO}
  vec3 aSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); }
  float campo(vec2 uv) {
    float aspecto = uResolucion.x / uResolucion.y;
    vec2 p = uv * vec2(aspecto, 1.);
    float rastro = textureLod(tRastro, uv, 0.).r;
    float total = length(max(uFoco, 1. - uFoco) * vec2(aspecto, 1.)) + .12;
    float circulo = uAbrir > 0. ? .5 + (uAbrir * total - length((uv - uFoco) * vec2(aspecto, 1.))) * 4. : -1.;
    if (rastro < .004 && circulo < -.4) return 0.;
    if (circulo > 1.6) return circulo;
    float onda = ruido3(vec3(p * 5., uTiempo * .35)) - .5;
    float fino = ruido3(vec3(p * 17., uTiempo * .6)) - .5;
    return max(rastro + (onda * .16 + fino * .05) * smoothstep(.05, .4, rastro), circulo + onda * .35);
  }
  void main() {
    float f = campo(vUv);
    vec2 px = 1.5 / uResolucion;
    vec2 g = vec2(campo(vUv + vec2(px.x, 0.)) - f, campo(vUv + vec2(0., px.y)) - f);
    float pendiente = length(g) + 1e-5;
    // Distancia al borde en píxeles: línea de grosor constante aunque el campo cambie
    float d = (f - .5) / pendiente * 1.5;
    float m = smoothstep(-.8, .8, d);
    vec2 refraccion = g / pendiente * exp(-abs(d) * .035) * .014 * vec2(uResolucion.y / uResolucion.x, 1.);
    vec3 color = vec3(0.);
    if (m < 1.) {
      color = texture2D(tSuperficie, vUv + refraccion).rgb;
      color.r = texture2D(tSuperficie, vUv + refraccion * 1.35).r;
    }
    if (m > 0.) {
      vec2 uv = vUv - refraccion * .8;
      vec3 i = texture2D(tInterior, uv).rgb;
      vec3 halo = textureLod(tInterior, uv, 3.).rgb * .22 + textureLod(tInterior, uv, 4.5).rgb * .24 + textureLod(tInterior, uv, 6.).rgb * .2;
      i = 1. - exp(-(i + halo * .8) * 1.25);
      color = mix(color, i, m);
    }
    float filo = exp(-abs(d) * .55), resplandor = exp(-abs(d) * .045);
    color += vec3(.72, .9, 1.) * filo * .9 + mix(vec3(.5, .1, .08), vec3(.08, .3, .5), m) * resplandor * .28;
    // Grano mínimo, solo para que los degradados no se corten en bandas
    float grano = (azar3(vec3(gl_FragCoord.xy, fract(uTiempo) * 60.)) - .5) * .009;
    gl_FragColor = vec4(aSrgb(clamp(color, 0., 1.)) + grano, 1.);
  }`;

export class Lente {
  readonly superficie: WebGLRenderTarget;
  readonly interior: WebGLRenderTarget;
  readonly foco = new Vector2(0.5, 0.5);
  /** 0: solo el rastro del cursor. 1: el interior cubre toda la pantalla. */
  abrir = 0;
  fuerza = 0;
  radio = 0.15;

  private huella: number[] = [];
  private rastro: [WebGLRenderTarget, WebGLRenderTarget];
  private anterior = new Vector2(0.5, 0.5);
  private escena = new Scene();
  private camara = new Camera();
  private triangulo: Mesh;
  private pincel: ShaderMaterial;
  private compuesto: ShaderMaterial;

  constructor(muestras: number, compacto: boolean) {
    const blanco = (extra = {}) => new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: muestras, ...extra });
    // Profundidad y plantilla solo sirven mientras se pinta: resolverlas al final cuesta carísimo en Windows (Direct3D)
    this.superficie = blanco({ type: UnsignedByteType, colorSpace: SRGBColorSpace, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false });
    // Los mipmaps del interior sirven de resplandor barato: se leen niveles bajos como desenfoque.
    this.interior = blanco({
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      ...(compacto && { type: UnsignedInt101111Type, format: RGBFormat }),
    });
    this.interior.scissorTest = true;
    const pista = () => new WebGLRenderTarget(2, 2, { type: HalfFloatType, format: RedFormat, depthBuffer: false });
    this.rastro = [pista(), pista()];

    this.pincel = new ShaderMaterial({
      vertexShader: VERTICE,
      fragmentShader: RASTRO,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPrevio: { value: null },
        uDesde: { value: this.anterior },
        uHasta: { value: this.foco },
        uPaso: { value: new Vector2() },
        uAspecto: { value: 1 },
        uRadio: { value: 0.15 },
        uFuerza: { value: 0 },
        uDecae: { value: 0.95 },
      },
    });
    this.compuesto = new ShaderMaterial({
      vertexShader: VERTICE,
      fragmentShader: COMPUESTO,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tSuperficie: { value: this.superficie.texture },
        tInterior: { value: this.interior.texture },
        tRastro: { value: null },
        uResolucion: { value: new Vector2(1, 1) },
        uFoco: { value: new Vector2(0.5, 0.45) },
        uTiempo: { value: 0 },
        uAbrir: { value: 0 },
      },
    });
    const geometria = new BufferGeometry();
    geometria.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.triangulo = new Mesh(geometria, this.pincel);
    this.triangulo.frustumCulled = false;
    this.escena.add(this.triangulo);
  }

  medir(ancho: number, alto: number, parteDelInterior: number) {
    this.superficie.setSize(ancho, alto);
    this.interior.setSize(Math.round(ancho * parteDelInterior), Math.round(alto * parteDelInterior));
    const escala = 200 / alto;
    const w = Math.max(2, Math.round(ancho * escala));
    for (const pista of this.rastro) pista.setSize(w, 200);
    this.pincel.uniforms.uPaso.value.set(1 / w, 1 / 200);
    this.pincel.uniforms.uAspecto.value = ancho / alto;
    this.compuesto.uniforms.uResolucion.value.set(ancho, alto);
  }

  /** Limita el dibujo del interior a la zona que la lente recorrió hace poco. */
  recortar() {
    const { width, height } = this.interior;
    if (this.abrir > 0) {
      this.interior.scissor.set(0, 0, width, height);
      this.huella.length = 0;
      return;
    }
    this.huella.push(this.foco.x, this.foco.y);
    if (this.huella.length > 90) this.huella.splice(0, 2);
    const margen = this.radio * 1.75;
    let [x0, y0, x1, y1] = [1, 1, 0, 0];
    for (let i = 0; i < this.huella.length; i += 2) {
      x0 = Math.min(x0, this.huella[i]);
      x1 = Math.max(x1, this.huella[i]);
      y0 = Math.min(y0, this.huella[i + 1]);
      y1 = Math.max(y1, this.huella[i + 1]);
    }
    const mx = (margen * height) / width;
    const izquierda = Math.max(0, Math.floor((x0 - mx) * width));
    const abajo = Math.max(0, Math.floor((y0 - margen) * height));
    const derecha = Math.min(width, Math.ceil((x1 + mx) * width));
    const arriba = Math.min(height, Math.ceil((y1 + margen) * height));
    this.interior.scissor.set(izquierda, abajo, Math.max(1, derecha - izquierda), Math.max(1, arriba - abajo));
  }

  /** Desde dónde se abre el interior cuando se hace scroll (el pecho). */
  centrarApertura(x: number, y: number) {
    this.compuesto.uniforms.uFoco.value.set(x, y);
  }

  pintar(renderer: WebGLRenderer, dt: number) {
    const u = this.pincel.uniforms;
    u.tPrevio.value = this.rastro[0].texture;
    u.uRadio.value = this.radio;
    u.uFuerza.value = this.fuerza;
    u.uDecae.value = Math.pow(0.952, dt * 60);
    this.triangulo.material = this.pincel;
    renderer.setRenderTarget(this.rastro[1]);
    renderer.render(this.escena, this.camara);
    renderer.setRenderTarget(null);
    this.rastro.reverse();
    this.anterior.copy(this.foco);
  }

  componer(renderer: WebGLRenderer, tiempo: number) {
    const u = this.compuesto.uniforms;
    u.tRastro.value = this.rastro[0].texture;
    u.uTiempo.value = tiempo;
    u.uAbrir.value = this.abrir;
    this.triangulo.material = this.compuesto;
    renderer.setRenderTarget(null);
    renderer.render(this.escena, this.camara);
  }

  /** Deja listos los dos materiales de la lente, cada uno con el destino en que se usa. */
  compilar(renderer: WebGLRenderer) {
    const esperas = ([[this.pincel, this.rastro[1]], [this.compuesto, null]] as const).map(([material, destino]) => {
      this.triangulo.material = material;
      renderer.setRenderTarget(destino);
      return renderer.compileAsync(this.escena, this.camara);
    });
    return Promise.all(esperas);
  }

  destruir() {
    [this.superficie, this.interior, ...this.rastro].forEach((r) => r.dispose());
    this.pincel.dispose();
    this.compuesto.dispose();
    this.triangulo.geometry.dispose();
  }
}
