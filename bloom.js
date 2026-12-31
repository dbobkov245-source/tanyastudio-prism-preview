// Prisme. Parametric glass sculpture, generated locally. No textures from the network.
(() => {
  'use strict';
  const {sin, cos, PI, sqrt, max, min} = Math;
  const tau = PI * 2;
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 nor;
    layout(location=2) in vec4 data;
    layout(location=3) in vec2 info;
    uniform float clock, scroll, opening;
    uniform vec2 turn;
    out vec3 normal, point;
    out vec2 uv;
    flat out vec2 tag;

    mat2 rot(float a) {
      float c=cos(a),s=sin(a);
      return mat2(c,s,-s,c);
    }
    void main() {
      float id=info.y, layer=info.x;
      vec3 p=pos, n=nor;
      uv=data.xy;
      tag=info;
      float a=data.z;
      if(layer < 3.) {
        // The hinge runs across the base of each petal. Lift and twist vary by whorl.
        float wave=sin(clock*.84 + id*5.7);
        float hinge = (.62+layer*.09)*(1.-opening) - scroll*(.28+layer*.11)
                    + wave*.052 + .026*sin(clock*1.4+id*3.1);
        float twist = .067*cos(clock*.57+id) + scroll*.22;
        p.yz=rot(twist)*p.yz;
        n.yz=rot(twist)*n.yz;
        p.xz=rot(hinge)*p.xz;
        n.xz=rot(hinge)*n.xz;
        a += .028*wave+layer*.1*scroll;
        p.xy=rot(a)*p.xy; n.xy=rot(a)*n.xy;
      }
      if(layer < 5.) {
        float spin = .12*sin(clock*.39) + .055*cos(clock*.51) + scroll*1.22 + (opening-1.)*.8;
        float pitch = -.43 + .16*sin(clock*.62) + turn.y*.38 + .36*scroll;
        float yaw = -.45 + .15*cos(clock*.51) + turn.x*.52 + .41*scroll;
        p.xy=rot(spin)*p.xy; n.xy=rot(spin)*n.xy;
        p.yz=rot(pitch)*p.yz; n.yz=rot(pitch)*n.yz;
        p.zx=rot(yaw)*p.zx; n.zx=rot(yaw)*n.zx;
        p.y+=.017*sin(clock*1.12);
      } else {
        p.xy+=.038*vec2(sin(clock*.8+id),cos(clock*.95+id*3.));
        p.xy+=turn*data.w*.12;
        p.xy=rot(scroll*data.w)*p.xy*(1.-scroll*.12);
      }
      point=p; normal=n;
      // A long macro lens, looking along -Z.
      float w=1.-p.z*.195;
      gl_Position=vec4(p.xy*.782,-.36*p.z,w);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 normal, point;
    in vec2 uv;
    flat in vec2 tag;
    uniform vec2 px;
    uniform sampler2D previous;
    uniform vec3 pigment, shadow, fire;
    uniform float clock;
    out vec4 frag;
    float sat(float x) {return clamp(x,0.,1.);}
    float sq(float x){return x*x;}
    float bell(float x,float w) {return exp2(-sq(x/w));}
    // Soft boxes, slender rim lamps and a dark studio horizon. Evaluated in reflection space.
    vec3 studio(vec3 r) {
      float y=r.y+.18*r.x-.09*r.z;
      float x=r.x-.23*r.y+.14*r.z;
      float roof=smoothstep(.25,.88,y);
      vec3 light=mix(shadow*.42, vec3(.94,.97,1.), roof);
      light+=mix(pigment,vec3(.94,.89,1.),.47)*.54*bell(y+.57,.28);
      light+=vec3(1.,.98,.96)*1.9*bell(y-.45,.087)*(1.-smoothstep(-.2,.72,x));
      light+=vec3(1.,1.,1.)*3.4*bell(y-.296,.013)*(1.-smoothstep(.21,.7,x));
      light+=vec3(.8,.99,1.)*1.5*bell(x+.59,.081)*smoothstep(-.96,.29,y);
      light+=fire*2.8*bell(x-.72,.16)*(.27+.73*smoothstep(.12,.89,r.z));
      light+=vec3(1.9,1.8,2.1)*bell(x-.47,.023)*(1.-smoothstep(-.83,-.13,y));
      light+=vec3(.9,.94,1.)*1.48*bell(y+.76,.052)*smoothstep(-.5,.95,x);
      light+=vec3(4.)*smoothstep(.988,.999,dot(r,normalize(vec3(-.05,.93,.28))));
      return light;
    }
    vec3 behind(vec2 coord) {
      vec4 back=texture(previous,coord);
      return back.rgb+(1.-back.a)*vec3(.90,.955,1.);
    }
    void main(){
      float layer=tag.x, seed=tag.y;
      vec3 eye=normalize(vec3(-point.xy*.195,1.-point.z*.195));
      vec3 n=normalize(normal);
      n*=sign(dot(n,eye));
      float t=uv.x,s=uv.y;
      float strands=0.;
      if(layer < 3.) {
        float u=s*(1.+.17*t)+.058*sin(s*6.+t*4.+seed)+.025*sin(s*17.+t+seed);
        float f=u*117.+1.7*sin(u*16.+t*5.);
        float fine=(1.-smoothstep(.12,3.6,fwidth(f)));
        strands=(sin(f)+.5*sin(f*1.91)+.33*sin(f*3.17))*fine;
        vec3 along=normalize(vec3(-point.y,point.x,.12));
        n=normalize(n + along*(strands*.013*sqrt(t)));
      }
      float v=abs(dot(n,eye));
      float edge=1.-min(1.,v);
      float fresnel=.048+.952*pow(edge,3.3);
      vec3 r=reflect(-eye,n);
      vec3 reflection=studio(r);
      vec3 col;
      if(layer<3. || layer>4.){
        // Transmission bends into the rendered lower whorl. RGB samples separate near the rim.
        vec2 coord=gl_FragCoord.xy*px;
        vec2 d=n.xy*(.017+.055*edge);
        vec3 through=vec3(.925,.959,1.);
        if(layer>.5) {
          through=behind(coord-d);
          through.r=behind(coord-d*1.14).r;
          through.b=behind(coord-d*.86).b;
        }
        float bands=.5+.5*sin(r.y*5.4+r.x*3.2+seed*.73+point.z*4.);
        float gleam=bell(r.x+.42*r.y-.13,.42);
        float pearl=bell(r.y-.75*r.x+.34,.31);
        float outer=smoothstep(.16,1.,t);
        float nearEdge=smoothstep(.82,1.,abs(s));
        float depth=sat((1.-t)*.86+layer*.06);
        float root=smoothstep(.02,.43,t);
        float fall=sat(.41 + n.y*.36 - n.x*.31 + point.y*.19 + .17*r.z);
        vec3 base=mix(shadow,pigment,.15+.83*fall);
        base=mix(base, vec3(.96,.96,1.),sat(.59*outer+.27*fall+.15*bands-.14));
        base=mix(base,shadow, .38*depth + .19*(1.-bands));
        base+=.17*gleam*vec3(.4,.98,1.);
        base=mix(base,fire,pearl*(.13+.47*outer)*smoothstep(-.6,.76,r.x));
        float path=sat(.15+.59*outer-.23*edge+.08*bands);
        col=mix(base, through*(.66+.34*pigment), path*.68);
        col*=.70+.30*root;
        col+=strands*(.021+.024*outer)+.072*nearEdge;
        // A thin nacreous film: interference shifts with the view, never with screen coordinates.
        vec3 film=.5+.5*cos(vec3(1.03,1.28,1.53)*(8.+9.*v+2.8*t+1.5*bands)+vec3(.4,1.,2.1));
        col+=film*(.12+.21*edge)*(.16+.84*outer);
        col+=fire*bell(v-.32,.1)*(.24+.38*bands)*outer;
        if(layer>4.) {
          col=mix(through, pigment,.15+.43*edge);
          col+=fire*.47*bell(n.y+.57,.17);
        }
        col=mix(col,reflection, .115+.82*fresnel);
        col+=max(vec3(0.),reflection-.94)*(.12+.22*outer);
        col+=vec3(.96,1.,1.)*bell(v-.085,.052)*.46;
        col+=pigment*bell(v-.21,.074)*.28;
        col+=.21*bell(r.y+.34*r.x+.48,.041)*vec3(.7,.97,1.);
        col=mix(col,col*col, .29);
      }else{
        float spec=pow(sat(dot(r,normalize(vec3(-.52,.78,.46)))),23.);
        vec3 metal=mix(vec3(.92,.64,.42),vec3(1.,.91,.75),.55+.45*n.y);
        if(layer>3.5) metal=vec3(.99,.958,.93);
        col=mix(shadow*.72,metal,sat(.52+.37*n.y-.13*n.x));
        col*=.6+.52*sat(point.z+.15);
        col+=metal*reflection*.55+spec;
      }
      // Roll the white point gently to keep colour in the brightest ridges.
      vec3 over=max(vec3(0.),col-.79);
      col=min(col,vec3(.79))+.24*(1.-exp(-over*4.2));
      frag=vec4(col,1.);
    }`;

  // Closed, double-skinned petals. Position and tangent normals are baked once,
  // leaving the GPU just the moving joints, lens and glass lighting each frame.
  function sculpture(lite) {
    const vertices=[], indices=[], passes=[];
    let start=0;
    const split=()=>{passes.push([indices.length-start,start*4]);start=indices.length;};
    function mesh(U,V,fn,angle,layer,id,drift=0) {
      const base=vertices.length/12;
      for(let i=0;i<=U;i++) for(let j=0;j<=V;j++){
        const u=i/U, v=j/V;
        const [x,y,z,t,s]=fn(u,v);
        vertices.push(x,y,z,0,0,0,t,s,angle,drift,layer,id);
        if(i<U&&j<V){
          const a=base+i*(V+1)+j,b=a+V+1;
          indices.push(a,b,a+1,b,b+1,a+1);
        }
      }
      const at=(i,j)=>(base+max(0,min(U,i))*(V+1)+(j+V)%V)*12;
      for(let i=0;i<=U;i++) for(let j=0;j<=V;j++){
        const l=at(i-1,j),r=at(i+1,j),a=at(i,j-1),b=at(i,j+1);
        const x=vertices[r]-vertices[l], y=vertices[r+1]-vertices[l+1], z=vertices[r+2]-vertices[l+2];
        const h=vertices[b]-vertices[a], k=vertices[b+1]-vertices[a+1], m=vertices[b+2]-vertices[a+2];
        const nx=y*m-z*k, ny=z*h-x*m, nz=x*k-y*h;
        const scale=1/max(1e-14,sqrt(nx*nx+ny*ny+nz*nz));
        const p=(base+i*(V+1)+j)*12+3;
        vertices[p]=nx*scale;vertices[p+1]=ny*scale;vertices[p+2]=nz*scale;
      }
    }
    function petal(angle,layer,id,length,breadth,pitch,twist) {
      const phase=id*3.427;
      const bias=.09*sin(phase*5.);
      mesh(lite?42:68,lite?72:126,(u,v)=>{
        const arc=.001+(PI-.002)*u, t=.5-.5*cos(arc), s=cos(v*tau);
        const bow=sin(arc), width=breadth*bow*(.50+.68*t)*(layer===0 ? .88 : 1);
        const wave=sin(s*5.4+phase+t*1.7), flute=sin(s*10.2-2.4*t+phase*1.37);
        const fold=(.072*wave+.024*flute+.005*sin(s*20+phase+t*4))*t;
        let x=.025+length*t-.076*width*s*s+fold*bow*.64;
        let y=width*s*(1+.056*wave)+t*t*bias;
        let z=.092*layer+.044*t + (.23+.023*layer)*t*t*(2.-t)
           + width*(s*s*.47+twist*s*(t+.44)) + fold*bow*1.37
           + .063*bow*sin(5.4*t+phase*.5)
           + (.037-.016*t)*sin(v*tau)*bow;
        z-=.094*t**8;
        const a=pitch+.14*sin(phase*.88)*s*bow;
        return [x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a),t,s];
      },angle,layer,id);
    }
    // Non-uniform phyllotaxis leaves an open side to the cup.
    [
      [ .18, 1.03,.51,-.09,.31],[1.31,1.03,.51,.08,-.07],
      [2.32,1.04,.49,-.17,.30],[3.36,.93,.52,.19,-.18],
      [4.44,1.04,.49,-.02,.25],[5.49,.98,.55,.09,.28]
    ].forEach(([a,l,w,h,k],i)=>petal(a,0,i,l,w,h,k));
    split();
    [
      [.68,.85,.447,.39,.27],[1.85,.77,.41,.32,.31],
      [3.20,.78,.39,.45,.16],[4.46,.86,.44,.36,.39],[5.81,.78,.38,.5,.26]
    ].forEach(([a,l,w,h,k],i)=>petal(a,1,i+6,l,w,h,k));
    split();
    [
      [.09,.55,.26,.51,.38],[1.63,.57,.29,.5,.40],
      [3.21,.56,.28,.51,.32],[4.82,.55,.29,.46,.38]
    ].forEach(([a,l,w,h,k],i)=>petal(a,2,i+11,l,w,h,k));
    split();
    function pearl(x,y,z,r,id,kind=4,drift=0) {
      const N=kind===5?36:14;
      mesh(N,N*2,(u,v)=>{
        const a=.001+u*(PI-.002),b=v*tau;
        return [x+r*sin(a)*cos(b),y+r*sin(a)*sin(b),z+r*cos(a),u,v];
      },0,kind,id,drift);
    }
    for(let i=0;i<32;i++) {
      const angle=i*2.39996, radius=.195*sqrt(i/32), height=.606+.056*sin(i*47)-radius*.5;
      const x=cos(angle)*radius, y=sin(angle)*radius;
      mesh(9,8,(u,v)=>[x*(.22+.78*u*u)+.004*cos(v*tau),y*(.22+.78*u*u)+.004*sin(v*tau),.16+u*(height-.16),u,v],0,3,i);
      pearl(x,y,height,.014+.009*(1+cos(i*2.67)),i,i%3===0?4:3);
    }
    split();
    [[-.97,.62,.19,.070,.92],[-.84,.75,0,.021,1.18],[.89,.68,.29,.041,1.1],
      [.82,-.72,.18,.093,.65],[.92,-.55,.15,.026,.9],[-.99,-.49,.29,.037,1.4]]
      .forEach(([x,y,z,r,d],i)=>pearl(x,y,z,r,i+8,5,d));
    split();
    return {vertexData:new Float32Array(vertices),elements:new Uint32Array(indices),passes};
  }

  function makeRenderer(canvas,lite) {
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:!lite,powerPreference:'low-power'});
    if(!gl) return null;
    function shader(type,src) {
      const sh=gl.createShader(type);
      gl.shaderSource(sh,src);
      gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const {vertexData,elements,passes}=sculpture(lite);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertexData,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW);
    [[3,0],[3,3],[4,6],[2,10]].forEach(([n,offset],i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,offset*4);
    });
    gl.enable(gl.DEPTH_TEST);
    const u={};
    for(const k of ['clock','turn','opening','scroll','px','pigment','shadow','fire']) u[k]=gl.getUniformLocation(program,k);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    let size=0;
    function resize(width) {
      const n=Math.round(width);
      if(size===n) return;
      size=canvas.width=canvas.height=n;
      gl.viewport(0,0,n,n);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.uniform2f(u.px,1/n,1/n);
    }
    function draw(time,open,progress,x,y,colors) {
      gl.uniform1f(u.clock,time);
      gl.uniform1f(u.opening,open);
      gl.uniform1f(u.scroll,progress);
      gl.uniform2f(u.turn,x,y);
      gl.uniform3fv(u.pigment,colors.slice(0,3));
      gl.uniform3fv(u.shadow,colors.slice(3,6));
      gl.uniform3fv(u.fire,colors.slice(6,9));
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(let i=0;i<passes.length;i++) {
        const [count,offset]=passes[i];
        if(i===1||i===2||(!lite&&i===4)) gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,size,size);
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,offset);
      }
    }
    return {resize,draw};
  }
  const palettes=[
    [.41,.54,1., .045,.078,.48, 1.,.66,.48],
    [1.,.52,.59, .46,.06,.34, 1.,.82,.39],
    [.30,.87,.84, .045,.20,.42, .95,.97,.49]
  ];
  window.PrismBloom={makeRenderer,palettes};
})();
