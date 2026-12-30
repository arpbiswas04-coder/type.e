// Section lofts in chassis coordinates. Each section specifies Z, width,
// centre height, depth and shoulder lift, from nose to rear fascia.
function rallyKit(T){
  const V=(...p)=>new T.Vector3(...p);
  function shell(rows){
    const splines=[1,2,3,4].map(k=>new T.CatmullRomCurve3(rows.map(r=>V(r[0],r[k],0))));
    const g=new T.PlaneGeometry(1,1,64,52),v=g.attributes.position;
    const power=x=>Math.sign(x)*Math.abs(x)**.61;
    for(let j=0;j<=52;j++){
      const [w,y,h,lift]=splines.map(c=>c.getPoint(j/52));
      for(let i=0;i<=64;i++){
        const a=i*Math.PI/32,x=power(Math.cos(a));
        v.setXYZ(j*65+i,w.y*x,y.y+h.y*power(Math.sin(a))+lift.y*x*x,w.x);
      }
    }
    const ids=g.index.array;
    for(let i=0;i<ids.length;i+=3)[ids[i],ids[i+2]]=[ids[i+2],ids[i]];
    g.computeVertexNormals();return g;
  }
  const body=shell([[-1.67,.01,.63,.01,0],[-1.55,.73,.65,.18,.04],[-1.15,.95,.73,.26,.11],[-.62,.88,.74,.34,.05],[0,.81,.69,.31,.03],[.58,.99,.77,.29,.11],[1.08,1.02,.79,.28,.07],[1.29,.94,.78,.25,.03],[1.33,.76,.76,.21,0],[1.34,.01,.75,.01,0]]);
  const wing=shell([[-.29,1.14,0,.016,.072],[-.16,1.17,.02,.066,.08],[.11,1.2,.055,.051,.076],[.28,1.23,.115,.022,.08]]);
  const tire=new T.LatheGeometry([[.244,-.25],[.33,-.285],[.423,-.279],[.47,-.241],[.488,-.19],[.488,.19],[.47,.241],[.423,.279],[.33,.285],[.244,.25],[.244,-.25]].map(p=>new T.Vector2(...p)),56);
  tire.rotateZ(Math.PI/2);
  const rubber=new T.MeshStandardMaterial({color:'#17161c',roughness:.68,side:T.DoubleSide});
  const tread=new T.BoxGeometry(.158,.04,.062);
  function wheel(parent,side,metal,form){
    form(parent,tire,rubber,0,0,0);
    const blocks=new T.InstancedMesh(tread,rubber,96),m=new T.Object3D();
    for(let i=0;i<96;i++){
      const row=i%3-1,a=Math.floor(i/3)*Math.PI/16+Math.abs(row)*.065;
      m.position.set(.158*row,.491*Math.cos(a),.491*Math.sin(a));
      m.rotation.set(a,row*.42,0);m.updateMatrix();blocks.setMatrixAt(i,m.matrix);
    }
    parent.add(blocks);
    form(parent,new T.TorusGeometry(.253,.028,10,42),metal,side*.272,0,0).rotation.y=Math.PI/2;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      form(parent,tread,metal,side*.292,.168*Math.cos(a),.168*Math.sin(a),.29,4,.63).rotation.x=a;
    }
  }
  function trim(p,form,color,metal,dark){
    const tube=(pts,r,mat)=>form(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),32,r,10),mat,0,0,0);
    form(p,body,color,0,0,0);
    form(p,wing,color,0,1.285,1);
    tube([[-.94,.62,1.26],[-.75,.55,1.39],[0,.53,1.41],[.75,.55,1.39],[.94,.62,1.26]],.052,metal);
    for(const s of [-1,1]){
      tube([[s*.9,.6,.66],[s*1.15,.73,.2],[s*1.12,.74,-.4],[s*.94,.58,-.82]],.055,metal);
      tube([[s*.76,1,.5],[s*.7,1.37,.29],[s*.53,1.52,.19],[s*.44,1.5,.18]],.048,dark);
      const lens=new T.MeshStandardMaterial({color:'#ff1a0b',emissive:'#ff2606',emissiveIntensity:2});
      for(const r of [.073,.093])form(p,new T.TorusGeometry(r,.012,10,36),lens,s*.665,.86,1.389);
      form(p,new T.CylinderGeometry(.112,.112,.086,32),dark,s*.665,.86,1.34).rotation.x=Math.PI/2;
      tube([[s*.91,.47,.91],[s*.87,.31,1.19],[s*.48,.31,1.27]],.048,metal);
    }
  }
  return {trim,wheel};
}
