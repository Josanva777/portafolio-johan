// El set de la superficie: pared roja, letras blancas, luces y entorno.
import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  NoBlending,
  NotEqualStencilFunc,
  PlaneGeometry,
  PMREMGenerator,
  RGBADepthPacking,
  Scene,
  ShadowMaterial,
  type Vector3,
  type WebGLRenderer,
} from "three";
import { ENTRADA, type UniformesEntrada } from "./letras";
import { parchar, PLANTILLA_MANO } from "./materiales";

export const ROJO = "#c5131f";
export const PARED_Z = -26;

/** Pinturas planas con sombra. No pasan por el mapeo tonal: el color sale exacto. */
function pintura(uniformes: Record<string, IUniform>, vertice: string, posicion: string, cuerpo: string) {
  const material = new ShadowMaterial();
  material.transparent = false;
  material.blending = NoBlending;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vMundo, vCara; ${vertice}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${posicion}\nvMundo = (modelMatrix * vec4(transformed, 1.)).xyz; vCara = normalize(mat3(modelMatrix) * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundo, vCara;")
      .replace("void main() {", `${Object.keys(uniformes).filter((u) => u.startsWith("p")).map((u) => `uniform vec3 ${u};`).join(" ")}
        float sombraSuave(float radio) {
          #if defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
            vec3 c = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
            c.z -= .0006;
            if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
            // Cinco muestras en el borde del disco: si coinciden, no hay penumbra y se ahorra el resto
            float giro = interleavedGradientNoise(gl_FragCoord.xy) * PI2, suma = 0.;
            for (int i = 0; i < 5; i++) { float a = giro + float(i) * 1.25664; suma += textureLod(directionalShadowMap[0], vec3(c.xy + vec2(cos(a), sin(a)) * radio, c.z), 0.); }
            if (suma < .01 || suma > 4.99) return suma / 5.;
            for (int i = 0; i < 14; i++) suma += textureLod(directionalShadowMap[0], vec3(c.xy + vogelDiskSample(i, 14, giro) * radio, c.z), 0.);
            return suma / 19.;
          #else
            return 1.;
          #endif
        }
        void main() {`)
      .replace("gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );", `${cuerpo}\ngl_FragColor = vec4(tono, 1.);`);
  };
  material.customProgramCacheKey = () => cuerpo + posicion;
  return material;
}

export function crearPared() {
  const pared = new Mesh(
    new PlaneGeometry(620, 420),
    pintura(
      { pClaro: { value: new Color("#d6182a") }, pOscuro: { value: new Color("#8e0b17") } },
      "",
      "",
      /* glsl */ `
        float foco = smoothstep(1., .0, length((vMundo.xy - vec2(-14., 4.)) * vec2(.0085, .0125)));
        vec3 tono = mix(pOscuro, pClaro, foco);
        tono *= mix(vec3(.5, .34, .36), vec3(1.), sombraSuave(.02));`,
    ),
  );
  pared.position.z = PARED_Z;
  pared.receiveShadow = true;
  return pared;
}

export function pinturaDeLetras(entrada: UniformesEntrada, cae: boolean) {
  const material = pintura(
    { ...entrada, uCae: { value: cae ? 1 : 0 }, pTinte: { value: new Color("#f3a9a6") } },
    ENTRADA,
    "transformed = entrar(transformed);",
    /* glsl */ `
      vec3 tono = mix(pTinte, vec3(1.), smoothstep(.4, .95, vCara.z));
      tono *= mix(vec3(.62, .42, .43), vec3(1.), sombraSuave(${cae ? ".006" : ".016"}));`,
  );
  if (cae) {
    material.stencilWrite = true;
    material.stencilFunc = NotEqualStencilFunc;
    material.stencilRef = PLANTILLA_MANO;
  }
  return material;
}

/** La sombra cae junto con las letras, no antes. Sale de un poco más atrás para no oscurecer los dedos que las tapan. */
export const profundidadDeLetras = (entrada: UniformesEntrada) =>
  parchar(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), {
    uniformes: { ...entrada, uCae: { value: 1 } },
    vertice: ENTRADA,
    // Mientras la letra viene cayendo desde arriba no proyecta: su sombra saldría cortada en la pared
    posicion: "vec3 q = entrar(transformed); transformed = q.y - transformed.y > .7 ? vec3(0., 0., 900.) : vec3(q.xy, q.z - .12);",
  });

/** Entorno para los reflejos: paredes rojas y cajas de luz, para que el personaje pertenezca al set. */
function crearEntorno(renderer: WebGLRenderer) {
  const caja = new Scene();
  const rojo = new Color("#c1121f").multiplyScalar(0.34);
  caja.add(new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: rojo, side: BackSide })));
  const luz = (ancho: number, alto: number, x: number, y: number, z: number, fuerza: number, color = "#ffffff") => {
    const panel = new Mesh(new PlaneGeometry(ancho, alto), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    caja.add(panel);
  };
  luz(7, 5, -6, 4.5, 7, 9, "#fff4ea");
  luz(3.5, 7, 8.5, 1.5, 3, 3.2, "#ffe9e2");
  luz(2.5, 8, -8, 1, -6, 7, "#ff5a48");
  luz(2.5, 8, 8, 2, -6.5, 9, "#ff7a66");
  luz(9, 3, 0, 5.9, 0, 2.2);
  const generador = new PMREMGenerator(renderer);
  const { texture } = generador.fromScene(caja, 0.03);
  generador.dispose();
  return texture;
}

export function iluminar(renderer: WebGLRenderer, escena: Scene, direccion: Vector3, mapaDeSombra: number) {
  escena.environment = crearEntorno(renderer);
  escena.environmentIntensity = 0.62;
  const principal = new DirectionalLight("#fff1e6", 2.5);
  principal.position.copy(direccion).multiplyScalar(150);
  principal.target.position.set(0, -10, 0);
  principal.position.add(principal.target.position);
  principal.castShadow = true;
  principal.shadow.mapSize.set(mapaDeSombra, mapaDeSombra);
  Object.assign(principal.shadow.camera, { left: -80, right: 80, top: 46, bottom: -46, near: 20, far: 260 });
  principal.shadow.bias = -0.0006;
  principal.shadow.normalBias = 0.12;
  principal.shadow.radius = 3.5;
  const relleno = new DirectionalLight("#ffece2", 0.68);
  relleno.position.set(50, 6, 90);
  const contraIzquierda = new DirectionalLight("#ffa08e", 2.2);
  contraIzquierda.position.set(58, 30, -90);
  const contraDerecha = new DirectionalLight("#ffd9cc", 1.8);
  contraDerecha.position.set(-62, 34, -80);
  escena.add(principal, principal.target, relleno, contraIzquierda, contraDerecha);
  return principal;
}
