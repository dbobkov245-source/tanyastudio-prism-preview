// Solid oval brass moulding, recessed silvered glass and a second fine brass hoop.
window.makeMirror = function(canvas,lite,images) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl)return null;
  const prog=gl.createProgram();
  function shader(type,src){
    const s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog,s);
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in float material;
    out vec3 N,P;
    out vec2 xy;
    flat out float id;
    uniform vec3 pose;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      vec3 p=position,n=normal;
      xy=p.xy/vec2(.746,1.);
      id=material;
      if(id>1.5){
        p.z-=.12;
        p.xy=rot(.32+pose.x*.32)*p.xy;
        n.xy=rot(.32+pose.x*.32)*n.xy;
        p.xz=rot(-pose.x*.72)*p.xz;
        n.xz=rot(-pose.x*.72)*n.xz;
      }
      p.yz=rot(pose.y)*p.yz;n.yz=rot(pose.y)*n.yz;
      p.xz=rot(pose.x)*p.xz;n.xz=rot(pose.x)*n.xz;
      p.xy=rot(pose.z)*p.xy;n.xy=rot(pose.z)*n.xy;
      N=n;P=p;
      gl_Position=vec4(p.xy*.793,-p.z*.5,1.-p.z*.205);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    in vec3 N,P;
    in vec2 xy;
    flat in float id;
    uniform vec3 pose;
    uniform float time,phase;
    uniform sampler2D A,B;
    uniform vec2 cropA,cropB;
    out vec4 color;
    float glow(float q,float w){float x=q/w;return exp(-x*x);}
    vec3 photo(sampler2D tex,vec2 crop,float r){
      vec2 uv=vec2(xy.x,-xy.y)*.5;
      // Independent movement behind the glass, with a narrow refracted bevel.
      uv*=1.-.043*smoothstep(.925,1.,r);
      uv.x=uv.x*.902+.064*pose.x;
      uv.y=uv.y*crop.x+crop.y-.025*pose.y;
      return texture(tex,uv+vec2(.5,0.)).rgb;
    }
    void main(){
      vec3 n=normalize(N),eye=normalize(vec3(-P.xy*.205,1.-P.z*.205));
      vec3 v=reflect(-eye,n);
      vec3 col;
      if(id<.5){
        float r=length(xy);
        float u=xy.x-.44*xy.y;
        float sweep=mix(-1.65,1.65,phase);
        float k=smoothstep(-.52,.52,sweep-u);
        col=mix(photo(A,cropA,r),photo(B,cropB,r),k);
        float stripe=u+.81*sin(.85*time)+pose.x*1.52;
        float shine=glow(stripe-.39,.22)*.14+glow(stripe-.09,.025)*.083;
        shine+=glow(sweep-u,.30)*.47+.19*glow(sweep-u+.25,.045);
        float windowLight=smoothstep(.45,1.2,-u+.21*cos(time*.72));
        col=mix(col,vec3(1.,.975,.91),shine+.18*windowLight+.02);
        col*=1.-.24*smoothstep(.91,.986,r);
        col+=smoothstep(.94,.987,r)*(.23+.17*sin(8.*xy.y+pose.x));
        col+=glow(r-.946,.0025)*.42;
      }else{
        // Studio softboxes and dark flags reflected in the curved metal.
        float y=v.y+.29*v.x+.17*v.z;
        float h=.12+.38*smoothstep(-.13,.43,y)+.65*glow(y+.55,.19);
        h+=.94*glow(y-.48,.095)+.78*glow(y+.18,.049)+.48*glow(y-.83,.28);
        h+=.95*glow(v.x+.4*v.z-.58,.13)+.41*glow(v.x+.12,.08);
        col=mix(vec3(.23,.097,.043),vec3(1.,.785,.424),clamp(h,0.,1.));
        col+=vec3(.38,.54,.7)*smoothstep(.86,1.47,h);
        col+=.45*pow(1.-abs(dot(eye,n)),4.);
      }
      color=vec4(col,1.);
    }`);
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const vertices=[],triangles=[],segments=lite?160:256;
  function ring(radius,profile,mat){
    const start=vertices.length/7, stride=profile.length;
    for(let i=0;i<=segments;i++){
      const a=i*Math.PI*2/segments, x=Math.cos(a),y=Math.sin(a);
      const f=Math.hypot(x/.746,y),nx=x/.746/f,ny=y/f;
      for(let j=0;j<stride;j++){
        const [d,z,angle]=profile[j];
        const c=Math.cos(angle);
        vertices.push(radius*x*.746+d*nx,radius*y+d*ny,z,c*nx,c*ny,Math.sin(angle),mat);
        if(i<segments&&j+1<stride){
          const k=start+i*stride+j;
          triangles.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
        }
      }
    }
  }
  function bead(radius,offset,z,size,id){
    const section=Array.from({length:17},(_,i)=>{
      const a=i*Math.PI/8;
      return [offset+size*Math.cos(a),z+size*Math.sin(a),a];
    });
    ring(radius,section,id);
  }
  vertices.push(0,0,0,0,0,1,0);
  for(let i=0;i<=segments;i++){
    const a=i*Math.PI*2/segments;
    vertices.push(.746*Math.cos(a),Math.sin(a),0,0,0,1,0);
    if(i)triangles.push(0,i,i+1);
  }
  ring(1,[[.013,-.069,0],[.013,.009,.22],[.009,.016,.92],[-.009,.017,1.6],[-.018,.012,2.54],[-.018,-.02,3.14]],1);
  bead(1,.007,.012,.011,1);
  bead(1,-.016,.009,.005,1);
  bead(1,.007,-.069,.008,1);
  bead(1.085,0,0,.0048,2);
  function buffer(type,values){
    gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,values,gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER,new Float32Array(vertices));buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles));
  [3,3,1].forEach((size,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,i*12)});
  gl.enable(gl.DEPTH_TEST);
  const u={};
  for(const name of ['A','B','pose','phase','time','cropA','cropB'])u[name]=gl.getUniformLocation(prog,name);
  const textures=images.map(image=>{
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);return tex;
  });
  gl.uniform1i(u.A,0);gl.uniform1i(u.B,1);
  const glints=canvas.parentNode.querySelectorAll('.ray');
  const crops=[[.806,.412],[.806,.495],[.806,.418]];
  return {
    resize(width){
      const n=Math.round(width);
      if(canvas.width!==n||canvas.height!==n){canvas.width=canvas.height=n;gl.viewport(0,0,n,n)}
    },
    draw(t,p,x,y,index){
      const i=Math.floor(index),j=(i+1)%3, k=index-i;
      const tilt=.17+.128*Math.sin(t*.89)+x*.155-.68*Math.sin(p*5.55)-.34*Math.exp(-2*t);
      const pitch=.035+.076*Math.sin(t*1.12)+y*.14+.16*Math.sin(p*6.);
      const roll=-.075+.041*Math.cos(t*.72)+.14*p;
      gl.uniform3f(u.pose,tilt,pitch,roll);
      // Project highlights from the brass lip rather than anchoring them to screen coordinates.
      glints.forEach((ray,k)=>{
        const a=2.47+k*Math.PI+.12*Math.sin(t+2*k)-.52*p;
        const X=.746*Math.cos(a),Y=Math.sin(a)*Math.cos(pitch),Z=Math.sin(a)*Math.sin(pitch);
        const u=X*Math.cos(tilt)-Z*Math.sin(tilt),v=X*Math.sin(tilt)+Z*Math.cos(tilt);
        const scale=39.65/(1-v*.205);
        ray.style.left=(50+scale*(u*Math.cos(roll)-Y*Math.sin(roll)))+'%';
        ray.style.top=(50-scale*(u*Math.sin(roll)+Y*Math.cos(roll)))+'%';
        ray.style.opacity=.6+.4*Math.sin(t*2.4+k*3+5*p);
      });
      gl.uniform1f(u.time,t);gl.uniform1f(u.phase,k);
      gl.uniform2fv(u.cropA,crops[i]);gl.uniform2fv(u.cropB,crops[j]);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textures[i]);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,textures[j]);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
    }
  };
};
