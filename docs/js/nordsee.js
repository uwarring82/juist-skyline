import * as T from '../vendor/three.module.min.js';

// Atmosphärischer Hintergrund, keine Wetter- oder Gezeitendaten. Die Horizontlinie
// bleibt beim Drehen der Vitrine fest. Wolken und Wellen brauchen keinen Animationstakt.
export function nordsee() {
  const material = new T.ShaderMaterial({
    uniforms: { tag: {value: 1}, gold: {value: 0}, format: {value: 1}, west: {value: 0} },
    depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 bild;
      void main() {
        bild = uv;
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      varying vec2 bild;
      uniform float tag, gold, format, west;
      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float wolken(vec2 p) {
        float a = 0.;
        for(int i=0;i<5;i++){
          a += (noise(p)-.5) * exp2(-float(i));
          p = mat2(1.93,.53,-.53,1.93)*p+13.;
        }
        return a;
      }
      void main() {
        float x=(bild.x-.5)*format;
        float y=bild.y-mix(.705,.634,smoothstep(.72,1.75,format));
        float leuchten=exp(-pow(abs(bild.x-.5-.32*west)*3.,2.));
        vec3 oben=mix(vec3(.021,.062,.141),vec3(.11,.38,.59),tag);
        vec3 rand=mix(vec3(.26,.425,.55),vec3(.862,.914,.912),tag);
        rand=mix(rand,vec3(1.,.52,.29)+leuchten*vec3(.14,.28,.19),gold);
        vec3 see=mix(vec3(.018,.075,.132),vec3(.102,.38,.45),tag);
        vec3 farbe;
        if(y>0.){
          float h=clamp(y/.34,0.,1.);
          vec2 uv=vec2(x, y);
          farbe=mix(rand,oben,pow(h,.63));
          float dunst=wolken(uv*vec2(3.2,12.)+18.);
          float faden=wolken(uv*vec2(8.,51.)+13.);
          farbe+= (.05+.12*tag)*smoothstep(.0,.08,y)*(.56*dunst+.44*faden);
          farbe+= smoothstep(.10,.51,dunst+faden*.45)*(.075+.24*tag)*(1.-h);
          vec2 s=uv*193.;
          vec2 z=floor(s);
          vec2 mitte=vec2(hash(z+2.),hash(z-4.))*.8+.1;
          float stern=1.-smoothstep(.0,.21,length(fract(s)-mitte));
          farbe+=stern*step(.977,hash(z))*(.2+.65*hash(z+1.))*smoothstep(.04,.27,y)*(1.-tag);
        } else {
          float tiefe=-y;
          float q=1./(.15+tiefe);
          vec2 p=vec2(x*q*6.,q*76.);
          float w=noise(p+noise(p*.56)*2.);
          float wellen=.52*w+.28*noise(p*vec2(2.2,1.9)+w)+.20*noise(p*4.+w*2.);
          float ferne=exp(-tiefe*8.);
          float glanz=.14+leuchten*.54;
          farbe=mix(see,rand,ferne*(.39+glanz*.26));
          farbe+=glanz*rand*.22*exp(-tiefe*3.);
          farbe+=((wellen-.5)*.49 + smoothstep(.66,.87,wellen)*glanz*.61)
              *rand*smoothstep(0.,.036,tiefe)*(.7+.3*ferne);
          farbe=mix(farbe,rand,.47*exp(-tiefe*220.));
        }
        farbe*=1.-.25*pow(abs(2.*bild.x-1.),2.)-.08*pow(abs(2.*bild.y-1.),2.);
        farbe+=(hash(gl_FragCoord.xy)-.5)*.014;
        gl_FragColor=vec4(farbe,1.);
      }`
  });
  const meer = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  meer.frustumCulled = false;
  meer.renderOrder = -10;
  return meer;
}

// Weicher Kontaktschatten aus den tatsächlichen Grundplatten. Wird einmal erzeugt.
export function abdruck(exemplare, seiten) {
  const bild = document.createElement('canvas');
  bild.width = 1200;
  bild.height = 520;
  const ctx = bild.getContext('2d');
  ctx.beginPath();
  const box = new T.Box3();
  for (const ex of exemplare) {
    if (seiten[ex.blatt].name !== 'Blaue Grundplatte') continue;
    box.copy(ex.kasten).applyMatrix4(ex.matrix);
    ctx.rect(120 + box.min.x/2, 380 - box.max.z/2,
             (box.max.x-box.min.x)/2, (box.max.z-box.min.z)/2);
  }
  ctx.fillStyle = '#041322';
  for (const [radius, deckung] of [[24,.6],[7,.72],[2,.8]]) {
    ctx.filter = 'blur(' + radius + 'px)';
    ctx.globalAlpha = deckung;
    ctx.fill();
  }
  const karte = new T.CanvasTexture(bild);
  karte.colorSpace = T.SRGBColorSpace;
  const schatten = new T.Mesh(new T.PlaneGeometry(2400,1040),
    new T.MeshBasicMaterial({map: karte, transparent: true, depthWrite: false}));
  schatten.rotation.x=-Math.PI/2;
  schatten.position.set(960, -1, -240);
  schatten.renderOrder = -2;
  return schatten;
}
