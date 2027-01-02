// PITCH NOTE field shaders. Real-time geometry and a single sun direction
// shared by the material, the ground projection and the net posts.
window.MatchShaders=(()=>{
  'use strict';
  const vertex=`#version 300 es
    precision highp float;
    precision highp int;
    layout(location=0) in vec3 coord;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 color;
    layout(location=3) in vec2 uv;
    layout(location=4) in float kind;
    uniform vec3 eye, forward, up, right, sun;
    uniform vec4 lens, sphere;
    uniform vec2 depth, spin;
    uniform float seconds, reaction, netSide;
    uniform vec4 waves[4];
    uniform int layer;
    uniform bool shadow;
    out vec3 pos, nrm, tint;
    out vec2 tile;
    out float id;
    // Vertex. World coordinates in metres, seconds of match animation, reaction 0..1.
// For reduced motion freeze seconds and pass zero reaction.
vec3 standMotion(vec3 p, vec3 n, float kind, float seconds, float reaction) {
    if (kind >= 1.0 && kind < 2.0) {
        float w = kind - 1.0;
        float wave = seconds * 9.2 + dot(p.xz,vec2(0.61,0.44));
        float bounce = sin(wave + w * 9.0);
        p.y += w * (0.019 * sin(wave * 0.39) + reaction * (0.19 + 0.16 * bounce));
        p.xz += vec2(n.z,-n.x) * w * (0.022 + 0.046 * reaction) * sin(wave * 0.36 + w * 8.0);
    } else if (kind >= 2.0 && kind < 3.0) {
        float w = kind - 2.0;
        float wave = seconds * 4.5 - 7.5 * w + dot(p.xz,vec2(0.36,0.31));
        p.xz += n.xz * w * (0.15 + 0.095 * reaction) * sin(wave);
        p.y += w * (0.090 + reaction * 0.14) * sin(wave * 0.72);
    }
    return p;
}
    vec3 stirNet(vec3 p){
      if(p.x*netSide<=0.)return p;
      float across=kind<=2.?uv.x:kind==3.?0.:1.;
      float height=kind==2.?1.:uv.y;
      float side=kind==1.?1.:kind==2.?uv.y:uv.x;
      float k=0.;
      for(int i=0;i<4;i++){
        vec4 w=waves[i];
        if(w.w<.03||w.z>1.1)continue;
        float du=i<2?w.x:i==2?0.:1.;
        float dv=i==1?1.:w.y;
        float dd=i==0?1.:i==1?w.y:w.x;
        vec3 delta=vec3((across-du)*7.44,(height-dv)*2.50,(side-dd)*2.20);
        float r=length(delta),time=w.z-r*.042;
        if(time>0.)k+=(1.-exp(-w.w/17.))*exp(-r*.83-4.2*time)*sin(21.*time);
      }
      k*=smoothstep(.0,.26,side)*smoothstep(.0,.14,height);
      p.x+=netSide*side*k*.94;
      p.y+=height*k*.37;
      p.z+=(across-.5)*k*.73;
      return p;
    }
    void main(){
      vec3 p=coord;
      if(layer==2&&kind==5.){
        p.z+=uv.x*(.085*sin(seconds*6.-uv.x*4.)+.04*sin(uv.x*8.+seconds*4.5));
        p.y+=uv.x*(.026*sin(seconds*4.5-uv.x*3.));
      }else if(layer==3)p=stirNet(p);
      else if(layer==4)p=sphere.xyz+sphere.w*coord;
      else if(layer==5)p=standMotion(coord,normal,kind,seconds,reaction);
      if(shadow){
        p-=sun*(p.y/sun.y);
        p.y=.012;
      }
      pos=p;nrm=normal;tint=color;tile=uv;id=kind;
      vec3 d=p-eye;
      float z=dot(d,forward);
      vec2 v=vec2(dot(d,right),dot(d,up))*lens.xy+z*lens.zw;
      gl_Position=vec4(v,z*depth.x+depth.y,z);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    precision highp int;
    in vec3 pos, nrm, tint;
    in vec2 tile;
    in float id;
    uniform vec3 eye,sun;
    uniform vec4 sphere;
    uniform vec2 spin;
    uniform sampler2D fibre, atlas;
    uniform int layer;
    uniform float reaction;
    uniform bool shadow;
    out vec4 ink;
    vec3 standLight(vec3 albedo, vec3 lit, float kind, float reaction) {
    return kind > 2.99 ? mix(lit,albedo * (1.06 + 0.08 * reaction),0.81) : lit;
}
    float box(vec2 v, vec2 r){
      vec2 d=abs(v)-r;
      return length(max(d,0.))+min(max(d.x,d.y),0.);
    }
    // Signed distances for regulation 105 × 68 m markings. Use local
    // derivatives so a long white line still fades smoothly in the distance.
    float markings(vec2 q,float pixel){
      vec2 a=abs(q);
      float d=abs(box(a,vec2(52.5,34.)));
      float circle=length(a);
      d=min(d,abs(circle-9.15));d=min(d,circle-.12);
      d=min(d,a.x);
      float area=52.5-a.x;
      d=min(d,abs(box(vec2(area-8.25,a.y),vec2(8.25,20.16))));
      d=min(d,abs(box(vec2(area-2.75,a.y),vec2(2.75,9.16))));
      float mark=length(vec2(area-11.,a.y));
      d=min(d,mark-.10);
      if(area>16.5)d=min(d,abs(mark-9.15));
      d=min(d,abs(length(a-vec2(52.5,34.))-1.));
      if(a.x>52.56||a.y>34.06)d=abs(box(a,vec2(52.5,34.)));
      float w=max(.007,.55*pixel);
      return (1.-smoothstep(max(0.,.058-w),.058+w,d))*min(1.,.125/max(.1,pixel));
    }
    vec3 grass(){
      vec2 p=pos.xz,a=abs(p);
      vec2 fp=fwidth(p);
      float pixel=max(fp.x,fp.y);
      vec3 noise=texture(fibre,p/vec2(63.5,52.2)).rgb-.5;
      vec3 finer=texture(fibre,p/vec2(8.,3.7)).rgb-.5;
      float rough=texture(fibre,p/vec2(143.,112.)).g-.5;
      float cloud=texture(fibre,p/vec2(215.,160.)).b-.5;
      float swath=(p.x+52.5+noise.g*.02)/5.8333333;
      float band=smoothstep(-.07,.07,sin(3.14159265*swath));
      float crosscut=sin(p.y*.974+noise.g*.035);
      float grain=.072*noise.r+.055*noise.g+.122*finer.r+.042*finer.g+.023*rough+.062*cloud;
      vec3 c=mix(vec3(.125,.382,.207),vec3(.206,.47,.248),band);
      c+=vec3(.011,.018,.010)*crosscut+grain*vec3(.91,1.,.77);
      // Worn goal mouths, foot traffic at the spot and around the centre.
      vec2 mouth=(a-vec2(51.4,.0))*vec2(.43,.20);
      float wear=1.-smoothstep(.0,1.4,length(mouth)+.23*rough+.42*noise.r);
      wear+=.36*(1.-smoothstep(.0,2.,length(a-vec2(41.5,0.))+.18*rough));
      wear+=.22*(1.-smoothstep(.0,3.3,length(a)+.56*rough));
      c=mix(c,vec3(.46,.40,.227)+.085*rough,.69*wear);
      float outer=box(p,vec2(53.4,34.9));
      c=mix(c,c*vec3(.67,.78,.84),smoothstep(-.05,.08,outer));
      if(a.x>58.6||a.y>39.7)c=vec3(.069,.222,.233)+.038*noise.r;
      // Chalk with a soft sawtooth edge, including the faint grass tint.
      float line=markings(p,pixel);
      c=mix(c,vec3(.942,.969,.88)+grain*.43,line*.87);
      // The near stand casts a long shadow across the corner in afternoon sun.
      float cover=smoothstep(24.5,26.1,p.y+.155*p.x+.0012*p.x*p.x);
      float edge=smoothstep(48.3,50.4,-p.x+.23*p.y);
      c*=mix(vec3(1.),vec3(.66,.78,.91),max(cover,edge));
      c+=.017*vec3(1.,.93,.61)*(1.-smoothstep(.0,63.,length(p)));
      return c;
    }
    vec3 football(vec3 n){
      // Twelve panels from the vertices of an icosahedron. Closest
      // face gives the accent, and the second closest gives its seam.
      n.xy=mat2(spin.x,-spin.y,spin.y,spin.x)*n.xy;
      n.xz=mat2(.8,-.6,.6,.8)*n.xz;
      vec3 a=abs(n);
      vec3 d=.525731*a+.850651*a.yzx;
      float top=max(d.x,max(d.y,d.z));
      float seam=min(abs(d.x-d.y),min(abs(d.y-d.z),abs(d.z-d.x)));
      float width=clamp(fwidth(top),.005,.07);
      float accent=smoothstep(.944-width,.944+width,top);
      vec3 cover=mix(vec3(.989),vec3(.029,.064,.16),accent);
      cover*=1.-.18*(1.-smoothstep(.002,.02+width,seam));
      return cover;
    }
    vec3 light(vec3 c,vec3 n,vec3 v){
      float lambert=max(0.,dot(n,sun));
      float gloss=pow(max(dot(normalize(sun+v),n),0.),24.);
      float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
      vec3 hemi=mix(vec3(.325,.394,.285),vec3(.63,.765,.88),.5+.5*n.y);
      vec3 e=hemi+vec3(1.,.965,.83)*lambert*.88;
      e*=mix(vec3(1.),vec3(.7,.78,.93),max(smoothstep(24.5,26.1,pos.z+.155*pos.x+.0012*pos.x*pos.x),smoothstep(48.3,50.4,-pos.x+.23*pos.z)));
      vec3 c2=c*c*e+.028*gloss+.018*rim*max(0.,n.y+.45);
      if(layer==1)c2*=mix(.59,1.,smoothstep(.0,.36,pos.y));
      return sqrt(max(vec3(0.),c2));
    }
    void main(){
      if(shadow){ink=vec4(.019,.061,.119,.43);return;}
      float d=distance(pos,eye);
      if(layer==0){ink=vec4(grass(),1.);return;}
      if(layer==3){
        vec2 scale=(id==1.?vec2(54.,18.):id==2.?vec2(54.,12.):vec2(15.,18.));
        vec2 v=tile*scale;
        vec2 aa=max(vec2(.01),fwidth(v));
        vec2 r=abs(fract(v+.5)-.5);
        vec2 mask=1.-smoothstep(vec2(0.),aa*.72+.027,r);
        float net=max(mask.x*min(1.,.23/aa.x),mask.y*min(1.,.23/aa.y));
        float wire=1.-smoothstep(.0,.018+fwidth(tile.x),min(min(tile.x,tile.y),min(1.-tile.x,1.-tile.y)));
        ink=vec4(.86,.94,.97,max(wire*.51,net*.74));return;
      }
      vec3 normal=normalize(nrm),albedo=tint;
      if(layer==4)albedo=football(normal);
      if(layer==5)albedo*=texture(atlas,tile).rgb;
      vec3 lit=light(albedo,normal,normalize(eye-pos));
      if(layer==5)lit=standLight(albedo,lit,id,reaction);
      float fog=smoothstep(40.,210.,d)*(layer==5?.31:.068);
      ink=vec4(mix(lit,vec3(.47,.68,.8),fog),1.);
    }`;
  return {vertex,fragment};
})();
