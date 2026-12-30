// Trozos de GLSL compartidos. Todo lo que cuelga de la cabeza usa las mismas funciones, así nada se despega.

/** Ojo: centro y radios del globo (elipsoide girado hacia afuera), y centro del iris. */
export const OJO = { x: 3.179, y: 3.006, z: 2.28, rx: 1.983, ry: 1.25, rz: 1.38, giro: 0.484 } as const;
/**
 * Centro de giro de cada ojo y distancia de ahí al borde del iris, en cm. `x` deja el iris centrado en la abertura de los párpados, como en la foto:
 * si se mueven los párpados hay que volver a medirlo, porque con un milímetro de más hacia la sien la mirada se desvía.
 */
export const IRIS = { x: 3.17, y: 2.94, z: 2.61, largo: 1.03 } as const;

const f = (n: number) => (Number.isInteger(n) ? `${n}.` : `${n}`);

export const RUIDO = /* glsl */ `
  float azar3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float ruido3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(
      mix(mix(azar3(i), azar3(i + vec3(1, 0, 0)), f.x), mix(azar3(i + vec3(0, 1, 0)), azar3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(azar3(i + vec3(0, 0, 1)), azar3(i + vec3(1, 0, 1)), f.x), mix(azar3(i + vec3(0, 1, 1)), azar3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

/** Relieve a partir de una altura h, usando derivadas de pantalla. */
export const RELIEVE = /* glsl */ `
  vec3 relieve(vec3 N, vec3 P, float h, float k) {
    vec3 dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, N), r2 = cross(N, dx);
    float d = dot(dx, r1);
    vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(d) * N - k * g);
  }`;

/** Giro de cabeza que se desvanece hacia la base del cuello. */
export const GIRO = /* glsl */ `
  uniform vec3 uGiro;
  const vec3 CUELLO = vec3(0., -11.5, -6.);
  mat3 rotCabeza(float y) {
    vec3 a = uGiro * smoothstep(-17.5, -7.5, y);
    float c1 = cos(a.x), s1 = sin(a.x), c2 = cos(a.y), s2 = sin(a.y), c3 = cos(a.z), s3 = sin(a.z);
    mat3 ry = mat3(c1, 0., -s1, 0., 1., 0., s1, 0., c1);
    mat3 rx = mat3(1., 0., 0., 0., c2, s2, 0., -s2, c2);
    mat3 rz = mat3(c3, s3, 0., -s3, c3, 0., 0., 0., 1.);
    return ry * rx * rz;
  }
  vec3 girar(vec3 p, float y) { return rotCabeza(y) * (p - CUELLO) + CUELLO; }`;

/**
 * El iris es un disco de verdad, perpendicular a la línea de la mirada, y los dos ojos comparten esa línea (`mirada.ts`).
 * Dibujado sobre el globo, que está inclinado hacia la sien para seguir la cara, cada ojo miraba por su lado.
 */
export const MIRADA = /* glsl */ `
  uniform vec2 uMira;
  const float LARGO = ${f(IRIS.largo)};
  vec3 centroDeOjo(float lado) { return vec3(${f(IRIS.x)} * lado, ${f(IRIS.y)}, ${f(IRIS.z)}); }
  /** Se cierran apenas para encontrarse en quien mira, a unos dos metros. */
  vec3 lineaDeOjo(float lado) { return normalize(vec3(uMira.x - .016 * lado, uMira.y, 1.)); }
  /** Punto del plano del iris que se ve a través de \`p\` (cm desde la pupila). \`ver\` apunta a la cámara; todo en el marco de la cabeza. */
  vec2 enIris(vec3 p, vec3 ver, float lado) {
    vec3 g = lineaDeOjo(lado), u = normalize(vec3(g.z, 0., -g.x)), q = p - centroDeOjo(lado);
    q -= ver * (dot(q, g) - LARGO) / max(dot(ver, g), .3);
    return vec2(dot(q, u), dot(q, cross(g, u)));
  }`;

/** Párpados: curvas medidas en la foto; el superior resbala sobre el globo. */
export const PARPADO = /* glsl */ `
  uniform float uParpado;
  float bordeSup(float t) { t = clamp(t, -1.62, 1.38); return 3.4222 + t * (0.0005 + t * (-0.3075 + t * (-0.006 - 0.0058 * t))); }
  float bordeInf(float t) { t = clamp(t, -1.62, 1.38); return 2.3221 + t * (-0.0467 + t * (0.1805 + t * (0.0697 + 0.0036 * t))); }
  /** Alto del pliegue sobre el borde del párpado. */
  float pliegue(float t) { return .35 * (1. - .234 * t * t); }
  vec3 parpado(vec3 p) {
    float t = abs(p.x) - 3.27;
    if (p.z < 1.2 || abs(t) > 1.85) return p;
    float a = bordeSup(t), b = bordeInf(t), alto = max(a - b, 0.), lateral = smoothstep(1.85, 1.35, abs(t));
    float medio = smoothstep(-.05, .05, p.y - (a + b) * .5);
    // La franja de las pestañas baja entera; lo que se estira es la piel guardada en el pliegue, y de ahí para arriba no se mueve nada
    float sup = medio * (1. - smoothstep(.4 * pliegue(t), pliegue(t), p.y - a)) * lateral;
    float inf = (1. - medio) * (1. - smoothstep(0., .6, b - p.y)) * lateral;
    float y = p.y + uParpado * alto * (.1 * inf - .95 * sup);
    float k = 1. - pow((abs(p.x) - ${f(OJO.x)}) / ${f(OJO.rx)}, 2.);
    float d1 = (p.y - ${f(OJO.y)}) / ${f(OJO.ry)}, d2 = (y - ${f(OJO.y)}) / ${f(OJO.ry)};
    p.z += ${f(OJO.rz)} * (sqrt(max(k - d2 * d2, .03)) - sqrt(max(k - d1 * d1, .03))) * max(sup, inf);
    p.y = y;
    return p;
  }`;

/** Mapeo tonal dentro de cada material: así la superficie cabe en 8 bits por canal y se pinta el doble de rápido. */
export const TONO = /* glsl */ `
// Curva ACES (ajuste de S. Hill), igual a la de three.js
vec3 aces(vec3 c) {
  const mat3 entra = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777);
  const mat3 sale = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  c = entra * (c / .6);
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
  return clamp(sale * c, 0., 1.);
}
// Para la piel: la curva sola enrojece las sombras. Se aplica al brillo y el tono se conserva, como en las fotos.
vec3 acesPiel(vec3 c) {
  float y = dot(c, vec3(.3, .59, .11));
  return clamp(mix(aces(c), c * (aces(vec3(y)).g / max(y, .0001)), .82), 0., 1.);
}
`;
