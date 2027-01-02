// PITCH NOTE field shaders. A shared light model for surfaces, the roof
// silhouette, player shadows and the net posts. Day / evening / night.
window.MatchShaders=(()=>{
  'use strict';
  const vertex=mode=>`#version 300 es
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
    #define LIGHTING ${mode}
    #if LIGHTING != 0
    uniform float bank;
    #endif
    uniform bool shadow;
    out vec3 pos, nrm, tint;
    out vec2 tile;
    out float id;
    // Home and visitor response, time since the goal or whistle and
    // the initiating end. A negative response freezes every pose.
    uniform vec4 support;
    vec3 standMotion(vec3 p,inout vec3 dye){
      if(kind<1.||kind>=3.||support.x<0.)return p;
      float e=p.x< -60.&&abs(p.z)<18.?support.y:support.x;
      if(support.z>=0.){
        float delay=.055+.0039*length(p.xz-vec2(support.w,0.));
        float waiting=support.w==0.?.178:e>.5?.41:.17;
        e=mix(waiting,e,smoothstep(delay,delay+.29,support.z));
      }
      if(eye.y>92.&&kind<2.){
        float w=kind<1.5?2.*(kind-1.):.7;
        p.y+=w*(.023+.134*e)*sin(4.2*seconds+p.x*.6+p.z*.77);
      }else if(kind<1.5){
        float w=2.*(kind-1.);
        float wave=dot(p.xz,vec2(.76,.53))+w*10.;
        float beat=sin(7.4*seconds+wave);
        float sway=sin(2.87*seconds+wave);
        p.y+=w*(.026*sway+e*(.244+.137*beat));
        p.xz+=vec2(normal.z,-normal.x)*w*(.036+.042*e)*sway;
      }else if(kind<2.){
        float code=floor((kind-1.5)*4096.);
        float joint=mod(code,16.),pose=floor(code/512.);
        float seed=mod(floor(code/16.),32.);
        float cycle=seconds*(5.37+.081*seed)+seed*1.32;
        float beat=sin(cycle),sway=sin(cycle*.436);
        vec2 facing=normalize(clamp(p.xz,vec2(-46.,-27.),vec2(46.,27.))-p.xz);
        vec2 along=vec2(facing.y,-facing.x);
        float body=joint==0.?0.:joint==1.?.66:joint==2.?1.:.78;
        p.y+=body*(.026*sway+e*(.28+.106*beat));
        p.xz+=body*((.04+.034*e)*sway*along+(.058*e+.026*beat)*facing);
        if(joint>=4.){
          float side=joint==8.?0.:mod(joint,2.)*2.-1.;
          bool hand=joint>=6.;
          float up=e*(.85+.147*beat);
          if(pose==0.){
            // Palms meet in front of the chest.
            p.y+=(hand?.043:.021)+up*(hand?.265:.14);
            if(hand)p.xz+=side*along*(.053*sin(cycle*1.74)-.014);
          }else{
            // Punch the air, salute with both arms or lift a scarf.
            up+=(1.-e)*(.5+.5*sway)*(pose==3.?.77:.34);
            if(pose==1.&&side<0.)up*=.24;
            p.y+=up*(hand?.485:.322);
            p.xz+=side*along*up*(hand&&pose!=3.?.145:.059);
          }
        }
      }else{
        vec2 along=vec2(normal.z,-normal.x);
        float gust=seconds*3.23+dot(p.xz,vec2(.535,.463));
        if(kind<2.24){
          p.xz+=normal.xz*(kind-2.)*(.174+.104*e)*sin(gust);
        }else{
          bool pole=kind>2.89;
          float u=pole?0.:(kind-2.25)/.58;
          float v=pole?0.:(uv.y*1024.-651.)/127.;
          float height=pole?(kind-2.9)/.06:1.-v*.5;
          float wave=gust-7.4*u-.64*v;
          float bend=sin(wave);
          float sway=sin(gust*.73)*(.17+.22*e);
          p.xz+=along*(sway*height-.134*u*(1.+bend));
          p.xz+=normal.xz*(u*(.216+.167*e)*bend);
          p.y+=u*(.148+.207*e)*sin(wave*.74)-height*sway*sway*.24;
          dye*=1.+.104*u*cos(wave);
        }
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
      tint=color;
      if(layer==2&&kind==5.){
        p.z+=uv.x*(.085*sin(seconds*6.-uv.x*4.)+.04*sin(uv.x*8.+seconds*4.5));
        p.y+=uv.x*(.026*sin(seconds*4.5-uv.x*3.));
      }else if(layer==3)p=stirNet(p);
      else if(layer==4)p=sphere.xyz+sphere.w*coord;
      else if(layer==5)p=standMotion(coord,tint);
      #if LIGHTING != 0
      float height=p.y;
      #endif
      if(shadow){
        #if LIGHTING == 2
          // The two long roof banks sit at Z +/-44 m and Y 23 m.
          // Use a weighted centre along each bank for its broad beam.
          vec2 source=vec2(.66*p.x+sign(bank)*9.,sign(bank)*44.);
          p.xz+=(p.xz-source)*(p.y/max(12.,23.-p.y));
        #else
        p-=sun*(p.y/sun.y);
        #endif
        p.y=.012;
      }
      pos=p;nrm=normal;tile=uv;id=kind;
      #if LIGHTING != 0
      if(shadow)tile.x=height;
      if(layer==5){
        // Undo the daytime vertex tint baked by StandModel before
        // applying directional sunset or the floodlit concourses.
        vec2 q=coord.xz+vec2(-.72,.356)*(22.5-coord.y);
        q=max(vec2(0.),abs(q)-vec2(46.,27.));
        float dark=kind<3.&&coord.y<20.75?clamp((dot(q,q)-273.)/61.,0.,1.):0.;
        tint/=vec3(1.,.986,.957)-dark*vec3(.26,.194,.082);
      }
      #endif
      vec3 d=p-eye;
      float z=dot(d,forward);
      vec2 v=vec2(dot(d,right),dot(d,up))*lens.xy+z*lens.zw;
      gl_Position=vec4(v,z*depth.x+depth.y,z);
    }`;
  const fragment=mode=>`#version 300 es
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
    #define LIGHTING ${mode}
    uniform float reaction,bank;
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
    // Intersect a ray towards the setting sun with the rounded opening
    // of StandModel's canopy. Its lip is higher at each stand's centre.
    float sunshine(vec3 p){
      vec2 reach=-sun.xz/sun.y;
      vec2 q=p.xz-reach*(21.9-p.y);
      vec2 crest=max(vec2(0.),1.-q.yx*q.yx/vec2(729.,2116.));
      q-=crest*crest*reach*vec2(1.66,3.62);
      vec2 r=max(vec2(0.),abs(q)-vec2(46.,27.));
      return 1.-smoothstep(17.0,19.1,length(r));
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
      #if LIGHTING == 1
        float sunlit=sunshine(pos);
        // The rake of the cut catches the last orange backlight.
        vec3 view=normalize(eye-pos);
        float glint=(.45+.55*band)*(.8+grain)*sunlit;
        float rake=max(0.,dot(view.xz,-sun.xz));
        vec3 shade=c*vec3(.71,.756,.94)+vec3(.018,.01,.022);
        vec3 warm=c*vec3(1.13,1.025,.861)+vec3(.083,.012,.002);
        c=mix(shade,warm,sunlit)+vec3(.091,.039,.007)*glint*(.69+1.25*rake*rake);
        vec3 chalk=mix(vec3(.815,.879,.94),vec3(1.,.96,.829),sunlit);
        return mix(c,chalk+grain*.41,line*.92);
      #elif LIGHTING == 2
        // Overlapping floodlight footprints. Keep broad changes in
        // irradiance independent of the narrow cut and the leaf grain.
        vec2 q=(a-vec2(25.,16.))/vec2(34.,24.);
        float beam=1.-smoothstep(.04,1.93,dot(q,q));
        float apron=smoothstep(-2.7,6.,outer);
        vec3 lit=c*vec3(.745,.974,.922)+vec3(.006,.011,.017);
        lit+=vec3(.011,.012,.008)*band;
        lit*=.772+.28*beam;
        // Raking views pick up a thin silver sheen from the wet cut.
        vec2 v=normalize(eye-pos).xz;
        float shine=max(v.x*v.x,v.y*v.y);
        lit+=vec3(.052,.069,.079)*shine*shine*(.35+.65*beam)*(.57+.43*band+grain);
        lit*=mix(vec3(1.),vec3(.55,.54,.83),apron);
        // Cool spill from the LED boards on the outside of the pitch.
        lit+=vec3(.0,.024,.093)*apron;
        return mix(lit,vec3(.917,.978,1.)+grain*.34,line*.931);
      #else
      c=mix(c,vec3(.942,.969,.88)+grain*.43,line*.87);
      // The near stand casts a long shadow across the corner in afternoon sun.
      float cover=smoothstep(24.5,26.1,p.y+.155*p.x+.0012*p.x*p.x);
      float edge=smoothstep(48.3,50.4,-p.x+.23*p.y);
      c*=mix(vec3(1.),vec3(.66,.78,.91),max(cover,edge));
      c+=.017*vec3(1.,.93,.61)*(1.-smoothstep(.0,63.,length(p)));
      return c;
      #endif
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
    #if LIGHTING != 0
    vec3 light(vec3 c,vec3 n,vec3 v){
      const bool night=LIGHTING==2;
      if(layer==5){
        // LED boards and lamps are light sources. Hospitality windows
        // retain their mullions, interior silhouettes and warm ceiling lamps.
        if(id>2.99){
          if(pos.y>16.)return c*(night?1.05:.96);
          return c*(1.039+.072*reaction)+vec3(.0,.014,.035);
        }
        if(tile.x<.31&&tile.y>.77&&tile.y<.893){
          float room=step(1.,mod(floor(tile.x*19.32)+floor(pos.x/27.)+floor(pos.z/28.),7.));
          vec3 bulb=mix(vec3(.63,.805,.965),vec3(1.,.761,.485),room);
          return c*.33+bulb*smoothstep(.039,.53,c.g)*(night?.774:.47);
        }
        if(night){
          // Each pair of lit bays is followed by a gap in the roof bank.
          // Round off the edges of their spill across the lower seats.
          float bay=abs(pos.x)>50.?(27.+sign(pos.x)*pos.z)/9.:(46.-sign(pos.z)*pos.x)/9.2;
          float d=abs(fract((bay+.5)/3.)-.5);
          float deck=1.-.345*smoothstep(3.4,19.,pos.y);
          float spill=1.-smoothstep(.04,.49,d);
          vec3 bowl=c*vec3(.522,.614,.777)*deck;
          bowl*=.711+.36*spill+.076*max(0.,dot(n,v));
          if(id>1.)bowl*=1.+reaction*.17;
          if(pos.y>17.)bowl+=vec3(.061,.132,.22)*spill;
          return bowl+vec3(.002,.011,.042)*(.8+.2*deck);
        }
      }
      vec3 e,spec;
      float rim=1.-clamp(dot(n,v),0.,1.);
      if(!night){
        float sunlit=sunshine(pos);
        float direct=max(0.,dot(n,sun))*sunlit;
        e=mix(vec3(.267,.311,.265),vec3(.626,.685,.91),.5+.5*n.y);
        e+=vec3(1.46,.866,.397)*direct;
        float gloss=pow(max(dot(normalize(sun+v),n),0.),19.);
        spec=vec3(1.,.588,.243)*sunlit*(.055*gloss+.073*rim*rim*direct);
      }else{
        vec3 a=normalize(vec3(-.34*pos.x-9.,23.-pos.y,-44.-pos.z));
        vec3 b=normalize(vec3(-.34*pos.x+9.,23.-pos.y,44.-pos.z));
        float key=max(0.,dot(n,a)),fill=max(0.,dot(n,b));
        e=mix(vec3(.211,.303,.256),vec3(.43,.549,.808),.5+.5*n.y);
        e+=vec3(.87,.912,1.08)*key+vec3(.922,.894,.787)*fill;
        float gloss=max(dot(normalize(a+v),n),dot(normalize(b+v),n));
        spec=vec3(.675,.891,1.)*(.047*pow(max(0.,gloss),26.)+.046*rim*rim*max(key,fill));
      }
      if(layer==4)e=max(e,vec3(.85));
      vec3 energy=c*c*e+spec;
      if(layer==1)energy*=mix(.49,1.,smoothstep(.0,.32,pos.y));
      return sqrt(max(vec3(0.),energy));
    }
    #else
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
    #endif
    void main(){
      #if LIGHTING != 0
      if(shadow){
        float contact=1.-smoothstep(.04,.72,tile.x);
        if(LIGHTING==1)ink=vec4(.065,.055,.144,.12+.29*sunshine(pos)+.077*contact);
        else ink=vec4(.009,.032,.077,(.129+.203*contact)*(bank< -1.5?1.4:1.));
        return;
      }
      #else
      if(shadow){ink=vec4(.019,.061,.119,.43);return;}
      #endif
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
      #if LIGHTING != 0
        float fog=smoothstep(21.,164.,d)*(layer==5?.226:.054);
        vec3 air=LIGHTING==1?vec3(.915,.564,.359):vec3(.091,.184,.34);
        ink=vec4(mix(lit,air,fog),1.);return;
      #else
      if(layer==5)lit=standLight(albedo,lit,id,reaction);
      float fog=smoothstep(40.,210.,d)*(layer==5?.31:.068);
      ink=vec4(mix(lit,vec3(.47,.68,.8),fog),1.);
      #endif
    }`;
  // Low replay cameras only. Keep the sky and its glare completely
  // outside the field program so normal gameplay pays no optical cost.
  const atmosphere={vertex:`#version 300 es
    precision highp float;
    precision highp int;
    uniform vec3 eye,forward,up,right,lamps[48];
    uniform vec4 lens;
    uniform vec2 depth;
    uniform int layer;
    out vec3 nrm;
    out vec2 tile;
    out float id;
    void main(){
      if(layer==6){
        // Reconstruct the actual asymmetric pinhole ray, including all
        // the offsets applied to a goal-line or tracking replay.
        vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        vec2 slope=(v-lens.zw)/lens.xy;
        nrm=forward+right*slope.x+up*slope.y;
        gl_Position=vec4(v,1.,1.);
        return;
      }
      vec3 source=lamps[gl_InstanceID];
      tile=vec2((gl_VertexID&1)==0?-1.:1.,gl_VertexID<2?-1.:1.);
      vec3 d=source-eye;
      float z=dot(d,forward);
      vec3 inward=abs(source.x)>50.?vec3(-sign(source.x),-.52,0.):vec3(0.,-.52,-sign(source.z));
      id=smoothstep(.15,.91,dot(normalize(inward),-normalize(d)));
      vec2 point=vec2(dot(d,right),dot(d,up));
      vec2 v=(point+tile*vec2(7.8,4.9))*lens.xy+z*lens.zw;
      // Shift depth only, keeping the optical centre on the fitting.
      gl_Position=vec4(v,z*depth.x+depth.y*z/max(.1,z-2.3),z);
    }`,fragment:`#version 300 es
    precision highp float;
    precision highp int;
    uniform vec3 sun;
    uniform sampler2D fibre;
    uniform int layer;
    uniform bool night;
    in vec3 nrm;
    in vec2 tile;
    in float id;
    out vec4 ink;
    vec4 sky(){
      vec3 ray=normalize(nrm);
      float h=clamp(ray.y,0.,1.);
      float haze=texture(fibre,ray.xz*vec2(2.1,1.7)+h*vec2(1.,7.)).b-.5;
      if(night){
        vec3 c=mix(vec3(.082,.168,.277),vec3(.011,.031,.104),smoothstep(.05,.48,h));
        return vec4(c+haze*.011,1.);
      }
      vec3 c=mix(vec3(1.,.685,.466),vec3(.30,.539,.805),smoothstep(.08,.54,h));
      float light=clamp(dot(ray,sun),.0,1.);
      c+=vec3(1.,.662,.323)*(.36*pow(light,19.)+.35*pow(light,274.));
      return vec4(c+haze*.046,1.);
    }
    void main(){
      if(layer==6){ink=sky();return;}
      float q=dot(tile,tile);
      float halo=.249*exp2(-6.3*q)+.395*exp2(-37.*q);
      float streak=.14*exp2(-tile.x*tile.x*6.-tile.y*tile.y*720.);
      ink=vec4(.648,.853,1.,(halo+streak)*id*(night?1.:.31));
    }`};
  // Specialise at compile time so daytime clients incur no runtime
  // branches for floodlights. Build the other variants on first use.
  const source=mode=>({vertex:vertex(mode),fragment:fragment(mode)});
  return {...source(0),source,atmosphere};
})();
