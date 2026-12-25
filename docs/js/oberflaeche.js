import * as T from '../vendor/three.module.min.js';

// Im fertigen Modell liegen die Röhren der normalen Rechtecksteine innen.
// Für den Rundgang genügt die Hülle aus den LDraw-Maßen mit kleinen Fasen.
// Sonderformen und die Anleitung behalten die vollständigen LDraw-Dreiecke.
function huelle({x,y,z}) {
  const box = new T.BoxGeometry(2*x,y,2*z,3,3,3);
  const {position,normal} = box.attributes;
  const farben = [];
  const radius = .43;
  for (let i=0;i<position.count;i++) {
    const p = new T.Vector3().fromBufferAttribute(position,i);
    const n = new T.Vector3();
    for (const [k,r] of [['x',x],['y',y/2],['z',z]]) {
      if (Math.abs(p[k]) > .8*r) n[k] = Math.sign(p[k]);
      p[k] = Math.sign(p[k])*(r-radius);
    }
    n.normalize();
    p.addScaledVector(n,radius);
    position.setXYZ(i,p.x,p.y+y/2,p.z);
    normal.setXYZ(i,n.x,n.y,n.z);
    const hell = p.y > 0 ? .78 : 1;
    farben.push(hell,hell,hell);
  }
  box.setAttribute('color',new T.Float32BufferAttribute(farben,3));
  return box;
}

export function oberflaeche(modell,gruppen,teile) {
  const besetzt = new Set(), noppen = [];
  const schluessel = (x,y,z) => [Math.round(x),Math.round(y),Math.round(z)].join();
  for (const gr of gruppen.values()) {
    const name=teile[gr.stuecke[0].id][0];
    if (!/^(Stein|Platte|Fliese) \d+ × \d+($|, unten verrippt$)/.test(name)) continue;
    const {x,y,z} = gr.stuecke[0].kasten.max;
    const glatt = name.startsWith('Fliese');
    if (!glatt) {
      gr.netz.geometry = huelle({x,y,z});
      gr.netz.material.flatShading = false;
      gr.netz.material.vertexColors = true;
    }
    for (const [index,ex] of gr.stuecke.entries()) {
      for (let i=10-x;i<x;i+=20) for (let j=10-z;j<z;j+=20) {
        const p = new T.Vector3(i,0,j).applyMatrix4(ex.matrix);
        besetzt.add(schluessel(p.x,p.y+y,p.z));
        if (!glatt) noppen.push({p,farbe:ex.farbe,ort:gr.netz.userData.orte[index]});
      }
    }
  }
  const frei=noppen.filter(({p})=>!besetzt.has(schluessel(p.x,p.y,p.z)));
  // Gleicher Radius, gleiche Höhe und Teilung wie bei der LDraw-Noppe.
  const profil=[[6,0],[6,3.55],[5.87,3.87],[5.55,4],[0,4]].map(([r,h])=>new T.Vector2(r,h));
  const form=new T.LatheGeometry(profil,16);
  form.rotateX(Math.PI);
  const stoff=new T.MeshStandardMaterial({roughness:.43,side:T.DoubleSide});
  const netz=new T.InstancedMesh(form,stoff,frei.length);
  netz.userData.orte=frei.map(n=>n.ort);
  netz.castShadow=netz.receiveShadow=true;
  const matrix=new T.Matrix4();
  frei.forEach(({p,farbe},i)=>{
    netz.setMatrixAt(i,matrix.makeTranslation(p));
    netz.setColorAt(i,farbe);
  });
  modell.add(netz);
}
