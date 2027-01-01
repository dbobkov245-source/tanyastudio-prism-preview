// A comb of fibres around a twisting elliptical section. Each guide carries a
// small family of hairs, with independent length, pigment and flyaway offsets.
window.PrismLock=(()=>{
  const palettes=[
    [.18,.071,.023, .753,.464,.216, 1.,.878,.663],
    [.38,.19,.109, .91,.651,.409, 1.,.935,.799],
    [.113,.042,.023, .438,.161,.067, .93,.562,.313]
  ];
  const vertex=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 tangent;
  layout(location=2) in vec4 fibre;
  layout(location=3) in vec2 params;
  uniform vec3 dark,mid,light;
  uniform vec4 move;
  uniform float opening;
  out vec4 colour;
  mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  void main(){
    float time=move.x, scroll=move.y, u=fibre.x;
    float phase=params.x;
    vec3 p=position;
    vec3 T=tangent;
    float k=5.4*u-1.26*time+phase*.15;
    float fan=sin(phase+4.*u);
    float twist=(scroll*1.48+.22*sin(time*.76))*(u-.4)+.085*move.z;
    float yaw=twist+.19*sin(.81*time)+move.z*.24+scroll*.44;
    float loosen=scroll*(.36+.52*u);
    float spread=.07+scroll*.37;
    p.x+=sin(k)*.064+fan*spread*.35;
    p.y+=cos(k)*.029;
    p.z+=cos(k)*.09;
    p.x=mix(p.x,(u-.5)*1.14+.35*sin(5.*u+time*.5)+fan*.23,loosen*.73);
    p.y=mix(p.y, .85-1.68*u,loosen*.40);
    T.x+=.075*cos(k)+.08*cos(phase+4.*u)*scroll;
    T.y-=loosen*.22;
    T.z-=.11*sin(k);
    p.xz=rot(yaw)*p.xz; T.xz=rot(yaw)*T.xz;
    float pitch=.12*cos(time*.68)+move.w*.21+scroll*.25;
    p.yz=rot(pitch)*p.yz; T.yz=rot(pitch)*T.yz;
    float roll=.02+.048*sin(time*.79)+scroll*.54-(1.-opening)*.3;
    p.xy=rot(roll)*p.xy; T.xy=rot(roll)*T.xy;
    gl_Position=vec4(p.xy*.917,-p.z*.59,1.-p.z*.14);
    T=normalize(T);
    vec3 eye=normalize(vec3(-p.xy*.14,1.));
    // Longitudinal sheen. Two broad studio strips and a narrower secondary glint.
    vec3 H=normalize(eye+normalize(vec3(-.57+.24*sin(time*.87),.85,.43)));
    vec3 F=normalize(eye+normalize(vec3(.84,-.37,.21)));
    float a=dot(T,H)+.049*sin(phase*2.)+fibre.y*.025;
    float b=dot(T,F)-.053*cos(phase);
    float glow=exp(-a*a*12.)+.56*exp(-b*b*21.);
    float shine=.59*exp(-a*a*107.)+.25*exp(-b*b*142.);
    float depth=clamp(.49+p.z*.92+.21*fibre.z+.09*sin(phase+u*8.),0.,1.);
    float intensity=clamp(.19+.54*depth+.20*glow+.16*fibre.y,0.,1.);
    vec3 c=mix(dark,mid,smoothstep(.05,.77,intensity));
    c=mix(c,light,smoothstep(.62,1.16,intensity));
    c*=.73+.31*depth+.17*fibre.y;
    c+=light*(.105*glow+.77*shine)*(.43+.67*depth);
    c+=vec3(1.,.88,.68)*.14*exp(-pow(abs(a-.095)*27.,2.));
    float alpha=fibre.w*smoothstep(0.,.055,u)*smoothstep(0.,.054,params.y-u);
    colour=vec4(c,alpha);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  in vec4 colour;
  out vec4 result;
  void main(){if(colour.a<.01)discard;result=colour;}`;
  const {sin,cos,PI,sqrt}=Math;
  const path=[
    [-.795,.388,-.20,.0],[-.47,.655,-.14,.116],[-.04,.71,.05,.21],
    [.354,.635,.23,.219],[.488,.396,.085,.19],[.239,.158,-.196,.244],
    [-.164,.083,-.119,.244],[-.476,-.077,.183,.178],[-.42,-.327,.32,.18],
    [-.074,-.42,.14,.197],[.31,-.39,-.126,.167],[.472,-.563,-.19,.115],
    [.293,-.789,.05,.08],[-.085,-.782,.13,.038],[-.35,-.57,.08,0]
  ];
  function sample(t){
    const x=t*(path.length-1),i=Math.floor(x),f=x-i;
    const b=path[i],a=path[i-1]||b,c=path[i+1]||b,d=path[i+2]||c;
    return b.map((v,k)=>v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k]))));
  }
  function build(lite){
    const N=lite?112:182,count=lite?970:2010;
    const data=new Float32Array(count*(N+1)*12),idx=new Uint32Array(count*(N+2));
    let seed=170,ptr=0,ind=0;
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const guides=Array.from({length:66},(_,i)=>{
      const a=rnd()*PI*2,r=sqrt(rnd());
      return [r*cos(a),r*sin(a),rnd()*6.28,rnd()-.5];
    });
    const curve=Array.from({length:N+1},(_,j)=>{
      const u=j/N,[x,y,z,w]=sample(u),l=sample(Math.max(0,u-.001)),h=sample(Math.min(1,u+.001));
      const a=Math.atan2(h[1]-l[1],h[0]-l[0])+PI*.5;
      return [x,y,z,w,cos(a),sin(a)];
    });
    for(let i=0;i<count;i++){
      const [g,h,phase,tint]=guides[i%guides.length];
      const stray=i%25===0;
      const scatter=stray ? .54 : .095;
      const across=g+(rnd()-.5)*scatter,deep=h+(rnd()-.5)*scatter;
      const salt=rnd()*6.28,shade=tint+1.25*(rnd()-.5),length=1-.135*rnd()**2;
      const root=rnd()**2*.108,opacity=stray ? .44 : .99;
      const base=ptr;
      for(let j=0;j<=N;j++){
        const u=j/N,[x,y,z,w,nx,ny]=curve[j];
        const a=7.4*u+.54*sin(11*u)+.12*sin(phase+u*9.);
        const f=sin(16*u+phase)*.115+sin(32*u+salt)*.023;
        const spread=stray ? .106 : .013;
        const width=w*(across*cos(a)-.59*deep*sin(a)+f)+spread*sin(salt+9*u)+.002*sin(salt+68*u);
        const depth=w*(across*sin(a)+.64*deep*cos(a)+.08*cos(17*u+phase));
        const drift=(.026+.044*cos(phase))*cos(phase+6*u);
        idx[ind++]=ptr/12;
        data[ptr++]=x+width*nx+drift+u**8*.04*sin(salt);
        data[ptr++]=y+width*ny+.055*cos(phase+6*u)+.018*sin(salt)*((1-u)**9+u**8);
        data[ptr++]=z+depth+.031*sin(14*u+phase);
        ptr+=3;
        data[ptr++]=u;data[ptr++]=shade;data[ptr++]=deep;
        data[ptr++]=opacity*Math.min(1,Math.max(0,(u-root)*38));
        data[ptr++]=phase;data[ptr++]=length;
      }
      idx[ind++]=0xffffffff;
      for(let j=0;j<=N;j++){
        const k=base+j*12,l=j?k-12:k,r=j<N?k+12:k;
        const x=data[r]-data[l],y=data[r+1]-data[l+1],z=data[r+2]-data[l+2];
        const inv=1/sqrt(x*x+y*y+z*z);
        data[k+3]=x*inv;data[k+4]=y*inv;data[k+5]=z*inv;
      }
    }
    return {data,idx};
  }
  function makeRenderer(canvas,lite){
    const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
    if(!gl)return null;
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const {data,idx}=build(lite);
    for(const [target,values] of [[gl.ARRAY_BUFFER,data],[gl.ELEMENT_ARRAY_BUFFER,idx]]){
      gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,values,gl.STATIC_DRAW);
    }
    [3,3,4,2].forEach((size,i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,48,[0,12,24,40][i]);
    });
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const loc=name=>gl.getUniformLocation(program,name);
    const [move,start,...pigment]=['move','opening','dark','mid','light'].map(loc);
    return {
      resize(width){
        const n=Math.round(width);
        if(n!==canvas.width||n!==canvas.height){canvas.width=canvas.height=n;gl.viewport(0,0,n,n)}
      },
      draw(time,opening,scroll,x,y,colors){
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform4f(move,time,scroll,x,y);gl.uniform1f(start,opening);
        pigment.forEach((u,i)=>gl.uniform3fv(u,colors.slice(i*3,i*3+3)));
        gl.drawElements(gl.LINE_STRIP,idx.length,gl.UNSIGNED_INT,0);
      }
    };
  }
  return {makeRenderer,palettes};
})();
