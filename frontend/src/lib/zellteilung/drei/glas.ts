/**
 * Stoffe der Glasbühne: Leuchttisch, Glasstäbe (Chromosomen), Perlen, Spindelfäden und die Zelle als Seifenhaut.
 * Alles ist gerechnet: Die Stäbe sehen den Leuchttisch durch sich hindurch, die Haut schillert nach ihrer Dicke.
 */
import * as THREE from "three";
import { RAUSCHEN } from "@/lib/blockbild/kit";

export const gemeinsam = () => ({ uZeit: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uRausch: { value: null as THREE.Texture | null } });
export type Gemeinsam = ReturnType<typeof gemeinsam>;

const STUDIO = /* glsl */ `
uniform float uZeit; uniform vec2 uPx; uniform sampler2D uRausch;
// Leuchttisch: warmes Licht in der Mitte, am Rand Tinte; darin zieht langsam gebrochenes Licht
vec3 tisch( vec2 q ) {
  float r = length( q * vec2( .8, 1.05 ) );
  vec3 c = mix( vec3( .98, 1.22, 1.18 ), vec3( .42, .56, .80 ), smoothstep( .0, .42, r ) );
  c = mix( c, vec3( .13, .085, .30 ), smoothstep( .26, .66, r ) ); c = mix( c, vec3( .014, .013, .05 ), smoothstep( .55, 1.1, r ) );
  // Breite, weiche Schlieren wie durch dickes Glas
  float a = texture2D( uRausch, q * vec2( .16, .10 ) + uZeit * vec2( .0021, .0013 ) ).r, b = texture2D( uRausch, q.yx * vec2( .13, .19 ) - uZeit * .0016 ).r;
  return c * ( .82 + .55 * smoothstep( .42, .72, a * .6 + b * .5 ) );
}
vec2 bild() { return ( gl_FragCoord.xy / uPx - .5 ) * vec2( uPx.x / uPx.y, 1. ); }
float kasten( vec2 p, vec2 g ) { vec2 d = smoothstep( g + .05, g - .05, abs( p ) ); return d.x * d.y; }
// Studio für die Spiegelungen: große Lichtwanne links oben mit Sprosse, schmale rechts, Schein von unten
vec3 studio( vec3 d ) {
  vec3 c = mix( vec3( .05, .045, .09 ), vec3( .20, .19, .27 ), smoothstep( -.4, .9, d.y ) );
  vec2 p = d.xy / max( .15, d.z + .55 );
  float w = kasten( p - vec2( -.55, .62 ), vec2( .34, .26 ) ) * ( 1. - .85 * kasten( p - vec2( -.55, .62 ), vec2( .0, .5 ) ) );
  c += vec3( 3.6, 3.5, 3.3 ) * w * step( -.4, d.z );
  c += vec3( .9, 1.1, 1.7 ) * kasten( p - vec2( .95, .1 ), vec2( .05, .55 ) ) * step( -.4, d.z );
  return c + vec3( .8, .6, .4 ) * smoothstep( .3, 1., -d.y ) * .5;
}
`;

export const stoffTisch = (g: Gemeinsam) => new THREE.ShaderMaterial({
  uniforms: { ...g }, depthWrite: false, depthTest: false,
  vertexShader: "void main() { gl_Position = vec4( position.xy, 1., 1. ); }",
  fragmentShader: `${STUDIO} void main() { gl_FragColor = vec4( tisch( bild() ), 1. ); }`,
});

/** Glasstab mit gedrehten weißen Fäden im Inneren */
export const stoffStab = (g: Gemeinsam) => new THREE.ShaderMaterial({
  uniforms: { ...g },
  vertexShader: /* glsl */ `
attribute vec3 aFarbe; attribute vec4 aWo; varying vec3 vN, vP, vF; varying vec4 vWo;
void main() { vN = normal; vP = position; vF = aFarbe; vWo = aWo; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`,
  // aWo: Lage entlang (Stücke), Winkel am Umfang, hervorgehoben, verblasst
  fragmentShader: /* glsl */ `
varying vec3 vN, vP, vF; varying vec4 vWo;
${STUDIO}
void main() {
  vec3 n = normalize( vN ), v = normalize( cameraPosition - vP ); float nv = clamp( dot( n, v ), 0., 1. );
  vec2 nb = ( viewMatrix * vec4( n, 0. ) ).xy, q = bild();
  // Der Stab wirkt wie eine Linse: Er zeigt den Tisch dahinter kopfüber, in der Mitte tief gefärbt, am Rand hell
  vec3 licht = tisch( q * .62 - nb * .2 ) * 1.75 + .22;
  // Am Rand eines Dreiecks kann die gemischte Farbe knapp unter null rutschen, pow gäbe dann NaN (schwarze Punkte)
  vec3 c = licht * pow( max( vF, vec3( .001 ) ), vec3( .42 + 1.05 * nv ) );
  float w = vWo.y * 2. + vWo.x * 2.3, vorn = smoothstep( .72, .98, sin( w ) ) , hinten = smoothstep( .72, .98, sin( -vWo.y * 2. + vWo.x * 2.3 + 1.7 ) );
  c = mix( c, licht * ( .55 + .45 * vF ) + .10, vorn * .30 * smoothstep( .1, .6, nv ) );
  c = mix( c, licht * ( .4 + .6 * vF ), hinten * .16 * nv );
  c += vF * pow( clamp( dot( n, normalize( vec3( .45, -.75, .35 ) ) ), 0., 1. ), 2.5 ) * .55;
  float f = .045 + .955 * pow( 1. - nv, 4.5 );
  c += studio( reflect( -v, n ) ) * f * 1.35;
  vec3 h = normalize( normalize( vec3( -.5, .75, .75 ) ) + v ); c += vec3( 2.4 ) * pow( max( dot( n, h ), 0. ), 190. );
  c += ( vF * .6 + .25 ) * vWo.z * ( .35 + pow( 1. - nv, 2. ) );
  gl_FragColor = vec4( mix( c, tisch( q ), vWo.w * .62 ), 1. );
}`,
});

export const stoffPerle = (g: Gemeinsam) => new THREE.ShaderMaterial({
  uniforms: { ...g },
  vertexShader: /* glsl */ `
varying vec3 vN, vP, vF;
void main() { vec4 p = instanceMatrix * vec4( position, 1. ); vP = p.xyz; vN = normal; vF = instanceColor; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: /* glsl */ `
varying vec3 vN, vP, vF;
${STUDIO}
void main() {
  vec3 n = normalize( vN ), v = normalize( cameraPosition - vP ); float nv = clamp( dot( n, v ), 0., 1. ); vec2 nb = ( viewMatrix * vec4( n, 0. ) ).xy;
  vec3 c = ( tisch( bild() * .6 - nb * .3 ) * 1.3 + .35 ) * pow( vF, vec3( .4 + .8 * nv ) ) + studio( reflect( -v, n ) ) * ( .05 + .95 * pow( 1. - nv, 4. ) );
  vec3 h = normalize( normalize( vec3( -.5, .75, .75 ) ) + v ); c += vec3( 3.5 ) * pow( max( dot( n, h ), 0. ), 120. );
  gl_FragColor = vec4( c, 1. );
}`,
});

export const stoffFaden = (g: Gemeinsam) => new THREE.ShaderMaterial({
  uniforms: { ...g }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: "attribute vec3 aWo; varying vec3 vWo; void main() { vWo = aWo; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }",
  // aWo: Lage 0…1, quer −1…1, Stärke
  fragmentShader: /* glsl */ `
varying vec3 vWo; uniform float uZeit;
void main() { float k = 1. - vWo.y * vWo.y, l = .75 + .25 * sin( vWo.x * 26. - uZeit * 1.6 ); gl_FragColor = vec4( vec3( 1., .97, .9 ) * ( .7 + .5 * k * k ), k * vWo.z * l * smoothstep( 0., .06, vWo.x ) ); }`,
});

/** Emailplättchen mit Genbuchstaben */
export const stoffZeichen = (karte: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { uKarte: { value: karte } }, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
attribute float aFeld; attribute float aBlass; varying vec2 vUv; varying float vBlass;
void main() {
  vUv = ( vec2( mod( aFeld, 4. ), 1. - floor( aFeld / 4. ) ) + uv ) / vec2( 4., 2. ); vBlass = aBlass;
  vec4 m = viewMatrix * instanceMatrix * vec4( 0., 0., 0., 1. ); float g = length( instanceMatrix[ 0 ].xyz ); m.xy += position.xy * g; m.z += .16; gl_Position = projectionMatrix * m;
}`,
  fragmentShader: "varying vec2 vUv; varying float vBlass; uniform sampler2D uKarte; void main() { vec4 c = texture2D( uKarte, vUv ); gl_FragColor = vec4( pow( c.rgb, vec3( 2.2 ) ) * 1.05, c.a * vBlass ); }",
});

/** Die Zelle: bis zu vier Kugeln, weich verschmolzen, als dünne schillernde Haut */
export const stoffHaut = (g: Gemeinsam, schritte: number) => new THREE.ShaderMaterial({
  uniforms: {
    ...g, uKugel: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 3)) }, /** Verschmelzung oben/unten und links/rechts */ uWeich: { value: new THREE.Vector2() },
    /** Glut an der Einschnürung, links/rechts und oben/unten */ uGlut: { value: new THREE.Vector2() }, uWahl: { value: -1 }, uInv: { value: new THREE.Matrix4() },
  },
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: "varying vec2 vXy; void main() { vXy = position.xy; gl_Position = vec4( position.xy, 0., 1. ); }",
  fragmentShader: /* glsl */ `
varying vec2 vXy; uniform vec4 uKugel[4]; uniform vec2 uWeich, uGlut; uniform float uWahl; uniform mat4 uInv;
${STUDIO}
${RAUSCHEN}
float weich( float a, float b, float k ) { if ( k < .001 ) return min( a, b ); float h = max( k - abs( a - b ), 0. ) / k; return min( a, b ) - h * h * k * .25; }
float haut( vec3 p ) {
  float a = length( p - uKugel[0].xyz ) - uKugel[0].w, b = length( p - uKugel[1].xyz ) - uKugel[1].w, c = length( p - uKugel[2].xyz ) - uKugel[2].w, d = length( p - uKugel[3].xyz ) - uKugel[3].w;
  float s = .018 * ( sin( p.x * 1.7 + uZeit * .7 ) + sin( p.y * 2.1 - uZeit * .6 ) + sin( p.z * 1.9 + uZeit * .5 ) );
  return weich( weich( a, b, uWeich.x ), weich( c, d, uWeich.x ), uWeich.y ) + s;
}
void main() {
  vec4 e = uInv * vec4( vXy, 1., 1. ); vec3 o = cameraPosition, d = normalize( e.xyz / e.w - o );
  // Erst dort anfangen, wo überhaupt eine Haut sein kann
  float tm = -dot( o, d ), t = tm - 6.8, ende = tm + 1.5, nah = 1e3; bool trifft = false;
  for ( int i = 0; i < ${schritte}; i++ ) { float h = haut( o + d * t ); nah = min( nah, h ); if ( h < .006 ) { trifft = true; break; } t += h * .96; if ( t > ende ) break; }
  if ( !trifft && nah > .03 ) discard;
  vec3 p = o + d * t; vec2 z = vec2( .012, 0. );
  vec3 n = normalize( vec3( haut( p + z.xyy ) - haut( p - z.xyy ), haut( p + z.yxy ) - haut( p - z.yxy ), haut( p + z.yyx ) - haut( p - z.yyx ) ) );
  float nv = clamp( dot( n, -d ), 0., 1. ), rand = pow( 1. - nv, 2.4 );
  // Seifenhaut: Dicke in nm, unten dicker, mit langsamen Schlieren; Gangunterschied → Farbe
  vec2 s = n.xy * 1.3 + vec2( n.z, uZeit * .02 ); s += ( vec2( fbm( s * 1.7, 3 ), fbm( s * 1.7 + 9., 3 ) ) - .5 ) * 1.3;
  float dicke = 330. - 150. * n.y + 260. * ( fbm( s * 1.5 + vec2( 0., uZeit * .03 ), 4 ) - .5 ), weg = 2. * 1.33 * dicke * sqrt( 1. - ( 1. - nv * nv ) / 1.77 );
  vec3 film = .5 - .5 * cos( 6.2832 * weg / vec3( 640., 535., 450. ) );
  film = mix( vec3( dot( film, vec3( .33 ) ) ), film, 1.25 );
  vec3 c = film * ( .012 + 1.25 * rand ) + studio( reflect( d, n ) ) * ( .022 + .5 * rand ) + vec3( 1.5, 1.45, 1.35 ) * pow( 1. - nv, 9. ) * .5;
  float deck = .01 + .5 * rand;
  // An der engsten Stelle glüht das Glas nach
  float lr = uGlut.x * exp( -p.x * p.x * 2.6 ), ou = uGlut.y * exp( -p.y * p.y * 3.4 );
  c += vec3( 4.4, 1.25, .22 ) * ( lr + ou ) * ( .16 + 1.2 * rand );
  if ( uWahl >= 0. ) for ( int i = 0; i < 4; i++ ) if ( float( i ) == uWahl && length( p - uKugel[i].xyz ) < uKugel[i].w + .1 ) c += vec3( .95, .72, .25 ) * ( .05 + 1.5 * rand );
  float da = trifft ? 1. : smoothstep( .03, .0, nah );
  gl_FragColor = vec4( max( c, 0. ), deck ) * da;
}`,
});

/** Buchstaben als Karte: vier Felder breit, zwei hoch. Dominant hell, rezessiv dunkel. */
export const ZEICHEN = ["D", "R", "G", "Z", "d", "r", "g", "W"] as const;
export function zeichenKarte(): THREE.Texture {
  const k = 128, c = document.createElement("canvas"); c.width = k * 4; c.height = k * 2; const x = c.getContext("2d")!;
  ZEICHEN.forEach((z, i) => {
    const mx = (i % 4 + .5) * k, my = (Math.floor(i / 4) + .5) * k, hell = z === z.toUpperCase(), sex = z === "Z" || z === "W";
    x.beginPath(); x.arc(mx, my, k * .42, 0, 7); x.fillStyle = sex ? "#5b4b86" : hell ? "#fffaf0" : "#211a35"; x.fill(); x.lineWidth = k * .06; x.strokeStyle = sex ? "#e9e0ff" : hell ? "#211a35" : "#fffaf0"; x.stroke();
    x.fillStyle = sex || !hell ? "#fffaf0" : "#211a35"; x.font = `800 ${k * .56}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "alphabetic";
    const m = x.measureText(z); x.fillText(z, mx, my + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
