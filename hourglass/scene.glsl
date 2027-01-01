// Studio space, Y up. Both the poster renderer and the WebGL scene use
// this surface description. Distances are in units of the outer bulb radius.
const float PI_H = 3.14159265;
float sat(float x){return clamp(x,0.0,1.0);}
float sq(float x){return x*x;}
vec3 rgb(float x){return vec3(x,x,x);}
float hash3(vec3 p){
  p=fract(p*0.1031);
  p+=rgb(dot(p,p.yzx+rgb(33.33)));
  return fract((p.x+p.y)*p.z);
}
float patinaNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(rgb(3.0)-2.0*f);
  vec3 a=vec3(1.0,0.0,0.0),b=a.zxy,c=a.yzx;
  return mix(mix(mix(hash3(i),hash3(i+a),f.x),mix(hash3(i+b),hash3(i+b+a),f.x),f.y),
    mix(mix(hash3(i+c),hash3(i+c+a),f.x),mix(hash3(i+c+b),hash3(i+c+b+a),f.x),f.y),f.z);
}
vec3 spinH(vec3 p,float angle){
  float c=cos(angle),s=sin(angle);
  return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
}
vec3 bodyH(vec3 world){return spinH(orbitH(world),uAngle);}
vec3 worldH(vec3 body){return unorbitH(spinH(body,-uAngle));}
float rounded(float x,float y,float bevel){
  return min(max(x,y),0.0)+length(max(vec2(x,y),vec2(0.0,0.0)))-bevel;
}
float bulb(vec3 p){
  float h=abs(p.y), r=length(p.xz);
  // Tangent concave and convex circular arcs form the blown neck.
  float d=h*0.425 < (0.425-r)*1.09 ? 0.35-length(vec2(r-0.425,h)) :
    length(vec2(r,h-1.09))-0.82;

  return max(d,h-1.755);
}
float bronze(vec3 p){
  float r=length(p.xz),h=abs(p.y);
  vec2 q=abs(p.xz)-vec2(0.797,0.797);
  float c=length(q);
  float d=rounded(c-0.073,h-1.69,0.009);
  if(h<1.27) return min(d,1.43-h);
  // Turned capitals, flared collars and a bead below each abacus.
  d=min(d,length(vec2(c-0.072,h-1.452))-0.019);
  d=min(d,rounded(c-0.079-(h-1.49)*0.25,abs(h-1.563)-0.063,0.009));
  d=min(d,rounded(c-0.129,abs(h-1.654)-0.012,0.012));
  d=min(d,rounded(c-0.14,abs(h-1.702)-0.024,0.01));
  // Raised foot and inner gasket.
  d=min(d,rounded(r-0.542,abs(h-1.727)-0.02,0.024));
  d=min(d,length(vec2(r-0.531,h-1.705))-0.025);
  // Stepped circular plinths and engraved drum.
  d=min(d,rounded(r-1.272,abs(h-1.759)-0.013,0.019));
  d=min(d,rounded(r-1.207,abs(h-1.812)-0.026,0.023));
  d=min(d,rounded(r-1.247,abs(h-1.929)-0.073,0.014));
  d=min(d,length(vec2(r-1.253,h-1.846))-0.018);
  d=min(d,length(vec2(r-1.253,h-2.012))-0.018);
  d=min(d,rounded(r-1.289,abs(h-2.059)-0.014,0.022));
  d=min(d,rounded(r-1.181,abs(h-2.093)-0.018,0.018));
  return d;
}
vec3 normH(vec3 p,bool metal){
  vec3 a=vec3(0.001,0.0,0.0),b=a.zxy,c=a.yzx;
  if(metal)return normalize(vec3(bronze(p+a)-bronze(p-a),bronze(p+b)-bronze(p-b),bronze(p+c)-bronze(p-c)));
  return normalize(vec3(bulb(p+a)-bulb(p-a),bulb(p+b)-bulb(p-b),bulb(p+c)-bulb(p-c)));
}
vec3 studio(vec3 d,float blur){
  d=worldH(d);
  float a=atan(d.x,d.z), y=d.y;
  vec3 gold=vec3(1.0,0.61,0.29);
  vec3 edge=mix(vec3(1.0,0.73,0.45),vec3(0.25,0.61,1.0),uBlue);
  // A tall silk, two strip lights and a warm bounce from below.
  float silk=exp(-pow(abs(a+1.15)/(0.116+blur),4.0)-pow(abs(y-0.34)/0.40,4.0));
  silk+=0.46*exp(-sq((a+1.39)/(0.026+0.35*blur))-sq((y-0.35)/0.36));
  float rim=exp(-sq((a-2.43)/(0.094+blur))-sq((y+0.06)/0.6));
  float line=exp(-sq((a+2.69)/(0.055+blur))-sq((y-0.02)/0.75));
  float card=exp(-sq((a-0.69)/(0.10+blur))-sq((y-0.14)/0.38));
  float overhead=pow(sat(y),8.0);
  // Two narrow reflected edges of the softbox, separated by a black flag.
  float glint=exp(-sq((a-1.67)/(0.034+blur))-sq((y+0.24)/0.44));
  float bounce=exp(-sq((a+0.28)/(0.59+blur))-sq((y+0.72)/0.13));
  return vec3(0.016,0.012,0.009)+gold*(0.24*pow(sat(-y),5.0)+line*5.0)
    +vec3(1.0,0.94,0.83)*(silk*4.0+overhead*1.7+card*1.3)+edge*(rim*6.0+glint*2.9)+gold*bounce*0.82;
}
float barH(vec2 p,vec2 a,vec2 b){
  vec2 u=b-a;
  return length(p-a-u*sat(dot(p-a,u)/dot(u,u)));
}
float fret(vec2 p){
  // A continuous carved meander, repeating around each rim.
  float d=abs(p.y-0.11);
  d=min(d,barH(p,vec2(0.09,0.11),vec2(0.09,0.89)));
  d=min(d,barH(p,vec2(0.09,0.89),vec2(0.87,0.89)));
  d=min(d,barH(p,vec2(0.87,0.89),vec2(0.87,0.34)));
  d=min(d,barH(p,vec2(0.87,0.34),vec2(0.36,0.34)));
  d=min(d,barH(p,vec2(0.36,0.34),vec2(0.36,0.61)));
  d=min(d,barH(p,vec2(0.36,0.61),vec2(0.64,0.61)));
  return d;
}
vec3 metalH(vec3 p,vec3 ray){
  vec3 n=normH(p,true);
  float h=abs(p.y),r=length(p.xz);
  vec2 q=abs(p.xz)-vec2(0.797,0.797);
  float age=patinaNoise(p*13.0)*0.62+patinaNoise(p*55.0)*0.24+patinaNoise(p*148.0)*0.14;
  // Fine lathe marks follow the turned surfaces and soften with distance.
  float tooling=sin(485.0*(abs(n.y)>0.6?r:h)+age*5.0)*(1.0-smoothstep(0.003,0.012,uPixel));
  if(h>1.73) n=normalize(n+vec3(n.x,0.0,n.z)*tooling*0.027+vec3(0.0,tooling*0.013,0.0));
  float polished=0.78;
  float groove=1.0;
  float a=atan(p.x,p.z);
  if(h<1.64 && r>0.88){
    float phase=atan(q.x,q.y)*(h<1.47?12.0:16.0);
    vec3 t=vec3(n.z,0.0,-n.x)*sign(p.x*p.z);
    float fluted=1.0-smoothstep(1.4,1.45,h)+smoothstep(1.49,1.53,h);
    n=normalize(n+0.39*sin(phase)*fluted*t);
    groove=1.0-fluted*0.5*pow(0.5+0.5*cos(phase),3.0);
  }else if(h>1.859 && h<2.0 && r>1.242){
    vec2 uv=vec2(fract(a*48.0/(2.0*PI_H)),(h-1.859)/0.141);
    float d=fret(uv);
    polished=1.0-smoothstep(0.041,0.075,d);
    groove=mix(0.11,1.15,polished);
    vec2 slope=vec2(fret(uv+vec2(0.01,0.0))-d,fret(uv+vec2(0.0,0.01))-d);
    n=normalize(n+40.0*(vec3(n.z,0.0,-n.x)*slope.x+vec3(0.0,sign(p.y)*slope.y,0.0))*exp(-sq((d-0.052)/0.023)));
  }else if(h>2.115){
    float incise=abs(fract(r*7.0)-0.5);
    groove=r>0.92?0.29+0.71*smoothstep(0.0,0.06,incise):0.32;
    if(r>0.98 && r<1.07) groove=0.2+0.8*pow(0.5+0.5*cos(a*80.0+64.0*r),2.0);
  }
  vec3 patina=vec3(0.12,0.069,0.032);
  vec3 base=mix(patina,vec3(0.79,0.368,0.117),sat(1.24*age+0.27*polished));
  float key=sat(dot(n,bodyH(normalize(vec3(-0.58,0.78,0.52)))));
  float contact=(h<1.73?0.22+0.78*smoothstep(0.0,0.48,1.73-h):1.0);
  if(h>1.718 && h<1.80 && abs(n.y)>0.2){
    float col=smoothstep(0.115,0.32,length(q));
    float seat=smoothstep(0.5,0.9,r);
    contact*=0.14+0.86*col*seat;
    vec3 sun=bodyH(normalize(vec3(-0.58,0.78,0.52)));
    vec2 delta=p.xz;
    float shade=length(delta+sun.xz*clamp(-dot(delta,sun.xz)/dot(sun.xz,sun.xz),0.0,1.1));
    contact*=0.36+0.64*smoothstep(0.32,0.85,shade);
    contact+=0.28*exp(-sq((r-0.78)/0.055))*col*sat(cos(a*3.0));
  }
  vec3 light=studio(reflect(ray,n),0.085+0.13*(1.0-age));
  float fresnel=pow(1.0-sat(dot(-ray,n)),4.0);
  base=mix(base,vec3(0.98,0.84,0.65),0.42*fresnel);
  return base*(light+rgb(0.023+0.16*key))*groove*contact*(0.46+0.92*age+0.055*tooling);
}

// Grain follows the vessel in object space. Only the narrow jet moves fast.
float sandH(vec3 p){
  float r=length(p.xz);
  float relief=smoothstep(0.74,1.0,abs(uUp.y));
  // Radial distance in the plane normal to gravity. This is also the
  // cone in Blood's pile_depth, including the small rounded peak.
  vec3 radial=p-uUp*dot(p,uUp);
  float shape=p.y*uUp.y>0.0 ? 0.078*exp(-sq(r/0.25)) : 0.54*sqrt(dot(radial,radial)+0.001);
  float level=dot(p,uUp)-(p.y>0.0?uTop:uBottom)+relief*shape;
  return max(bulb(p)+0.038,level);
}
vec3 ochre(vec3 p,vec3 n){
  float r=length(p.xz);
  float detail=1.0-smoothstep(0.002,0.014,uPixel);
  // Use continuous grains in vessel space. Fade out subpixel frequencies.
  float grit=patinaNoise(p*88.0);
  float facets=hash3(floor(p*220.0));
  float fine=mix(grit,facets,0.62*detail);
  float impactRadius=length(p-uUp*dot(p,uUp));
  float impact=exp(-sq(impactRadius/0.21))*uFlow*smoothstep(-0.01,0.06,uFront+dot(p,uUp));
  if(p.y*uUp.y<0.0 && dot(n,uUp)>0.5){
    float wave=sin(91.0*impactRadius-12.0*uClock+grit)*impact;
    vec3 radial=p-uUp*dot(p,uUp);
    n=normalize(n+radial*(wave*0.82));
    fine+=wave*0.065;
  }
  vec3 key=bodyH(normalize(vec3(-0.63,0.68,0.48)));
  float facing=sat(dot(n,key));
  float ao=0.60+0.40*smoothstep(0.0,0.14,-bulb(p));
  ao*=0.34+0.66*smoothstep(0.0,0.38,1.77-abs(p.y));
  float shaft=length(abs(p.xz+key.xz*0.34)-vec2(0.797,0.797));
  ao*=0.46+0.54*smoothstep(0.02,0.23,shaft);
  vec3 local=worldH(p);
  float lobe=local.x-0.28+0.21*p.y+0.19*local.z+0.13*sin(3.7*p.y);
  float caustic=0.58*exp(-sq(lobe/0.137))+0.65*exp(-sq((lobe+0.087)/0.031));
  if(p.y*uUp.y<0.0)caustic+=0.74*exp(-sq((r-0.48-0.09*local.x)/0.052))*sat(n.y);
  vec3 light=vec3(1.0,0.59,0.21)*(0.14+0.66*facing+caustic*0.56);
  float glitter=pow(facets,23.0)*sat(0.28+facing)*detail;
  if(p.y*uUp.y<0.0) light+=vec3(0.42,0.21,0.07)*impact;
  return (light*(0.54+fine*0.87)+vec3(1.8,1.21,0.56)*glitter)*ao;
}
vec3 backdrop(vec3 ray){
  vec3 d=worldH(ray);
  float y=d.y+uTilt;
  float glow=exp(-27.0*(sq(d.x)+sq(y+0.018)));
  float haze=exp(-sq((y+0.164)/0.04)-sq(d.x/0.15));
  float contact=exp(-sq((y+0.19)/0.014)-sq(d.x/0.11));
  return mix(vec3(0.0015,0.0017,0.0024)+vec3(0.020,0.009,0.004)*glow+vec3(0.027,0.013,0.006)*haze,
             vec3(0.001,0.003,0.009)+vec3(0.013,0.055,0.135)*glow,uBlue)*(1.0-0.94*contact);
}
vec3 throughH(vec3 p,vec3 d){
  vec3 n=normH(p,false);
  float cosine=sat(dot(-d,n));
  vec3 walls=studio(reflect(d,n),0.002);
  float grazing=1.0-cosine;
  float seam=exp(-sq((cosine-0.31)/0.052));
  walls+=vec3(0.32,0.22,0.13)*seam;
  float f=0.043+0.957*pow(1.0-cosine,5.0);
  vec3 first=refract(d,n,0.67114);
  vec3 startH=p+first*(0.034/max(0.45,-dot(first,n)));
  vec3 inner=normH(startH,false);
  vec3 transmitted=refract(first,inner,1.49);
  if(dot(transmitted,transmitted)<0.1) return walls*0.61+vec3(0.12,0.054,0.017);
  vec3 v=normalize(transmitted);
  vec3 q=startH;
  vec3 inside=backdrop(v);
  float depth=0.0;
  bool found=false;
  for(int i=0;i<56;i++){
    float s=sandH(q);
    if(s<0.0012){
      vec3 a=vec3(0.002,0.0,0.0),b=a.zxy,c=a.yzx;
      vec3 normal=normalize(vec3(sandH(q+a)-sandH(q-a),sandH(q+b)-sandH(q-b),sandH(q+c)-sandH(q-c)));
      inside=ochre(q,normal);
      found=true;
      break;
    }
    float exitD=-bulb(q);
    if(exitD<0.001) break;
    // Limit a step only when crossing the aperture. A ray running nearly
    // parallel to the throat must still traverse the entire glass interior.
    float stepH=max(0.0012,0.80*min(s,exitD));
    if(q.y*v.y<0.0)stepH=min(stepH,abs(q.y/v.y)+0.0002);
    q+=stepH*v;
    depth+=stepH;
  }
  if(!found){
    vec3 rear=normH(q,false);
    // Trace the second glass wall, including the refracted rear columns.
    vec3 rearGlass=refract(v,-rear,0.67114);
    vec3 rearInner=normH(q-0.034*rearGlass,false);
    vec3 second=refract(rearGlass,-rearInner,1.49);
    vec3 outH=dot(second,second)>0.1?normalize(second):reflect(v,rear);
    inside=backdrop(outH)+studio(reflect(v,rear),0.012)*0.052;
    vec3 behind=q+0.01*outH;
    for(int j=0;j<34;j++){
      if(abs(behind.z)>1.34 || abs(behind.x)>1.34 || abs(behind.y)>2.14)break;
      float distH=bronze(behind);
      if(distH<0.002){ inside=0.63*metalH(behind,outH); break; }
      behind+=outH*distH;
    }
  }
  // In object space gravity points down -uUp. Trace the closest point
  // of the refracted segment to that line, stopping at glass or sand.
  vec3 across=v-uUp*dot(v,uUp);
  float hit=clamp(-dot(startH,across)/max(0.0001,dot(across,across)),0.0,depth);
  vec3 jet=startH+hit*v;
  float drop=-dot(jet,uUp);
  vec3 offAxis=jet+drop*uUp;
  float radius=length(offAxis);
  float receiving=uUp.y>=0.0?uBottom:uTop;
  float slope=smoothstep(0.74,1.0,abs(uUp.y))*0.54;
  float altitude=-drop-receiving+slope*sqrt(radius*radius+0.001);
  float peak=-drop-receiving+slope*sqrt(0.001);
  if(drop>-0.042 && altitude>-0.04 && radius<0.16 && uFlow>0.0){
    vec3 side=cross(uUp,v)/max(0.001,length(across));
    // Solve y = v0*t + g*t²/2 backwards. Texture is carried by emission
    // time, so adjacent frames follow the same grains as they accelerate.
    float flight=(sqrt(1.96+2.0*uGravity*max(0.0,drop))-1.4)/uGravity;
    float birth=uClock-flight;
    float feed=uFlow*smoothstep(-0.018,0.044,uFront-drop);
    float velocity=1.4+uGravity*flight;
    // Contraction follows constant mass flux. Fan the grains slightly
    // during free fall. At the throat they still span the entire opening.
    float jetAge=smoothstep(0.0,0.16,drop);
    float widthH=mix(0.037,0.0215*sqrt(1.4/velocity),jetAge)*sqrt(feed);
    float aa=max(0.0012,uPixel*0.68);
    vec3 scatter=rgb(0.0);
    if(radius<0.067){
      float sway=(0.0009*sin(17.0*birth)+0.0007*sin(27.0*birth))*jetAge;
      vec3 center=offAxis-side*sway;
      float lane=dot(center,side);
      float detail=1.0-smoothstep(0.002,0.010,uPixel);
      float bands=patinaNoise(vec3(lane*183.0,birth*76.0,3.6));
      float grains=patinaNoise(vec3(lane*392.0,birth*280.0,7.1));
      float fleck=mix(bands,grains,detail*0.78);
      float thickness=widthH*(0.91+0.17*bands);
      float distH=length(center);
      float density=1.0-smoothstep(max(0.0,thickness-aa),thickness+aa,distH);
      float dust=exp(-sq((distH-thickness)/(0.002+0.006*jetAge)));
      density+=dust*smoothstep(0.55,0.89,fleck)*(1.0-density);
      // Intersect the finite refracted segment, fading into the bed only
      // where its real surface covers the stream. No screen-space stripe.
      float joinH=smoothstep(-0.034,0.004,drop)*smoothstep(-0.009,0.008,altitude);
      float core=sat(1.0-distH/max(thickness,0.001));
      float lightH=0.24+0.54*fleck+0.23*bands+0.18*core;
      vec3 gold=vec3(1.0,0.62,0.24)*lightH+vec3(0.85,0.66,0.39)*pow(fleck,5.0)*2.2;
      inside=mix(inside,gold,sat(density*joinH*sqrt(feed)*(0.69+0.39*fleck)));
    }
    // Short ballistic arcs at the impact point. A few grains roll down
    // the cone, while the body of the pile follows Blood's volume integral.
    if(abs(altitude)<0.14){
      float spray=0.0;
      for(int k=0;k<9;k++){
        float seedH=float(k)*0.618034;
        float phase=fract(uClock*(2.7+fract(seedH)*1.3)+seedH);
        float travel=phase*(0.042+0.083*fract(9.17*seedH));
        float h=phase*(1.0-phase)*(0.09+0.18*fract(7.39*seedH))
          -slope*(sqrt(travel*travel+0.001)-sqrt(0.001));
        float signH=(k%2)==0?1.0:-1.0;
        float distanceH=length(vec2(dot(offAxis,side)-signH*travel,peak-h));
        spray+=exp(-sq(distanceH/(0.0037+0.36*aa)))*(1.0-phase);
      }
      scatter=vec3(1.0,0.68,0.26)*spray*1.65*feed;
    }
    inside+=scatter;
  }
  float edge=pow(grazing,2.5);
  vec3 absorption=mix(rgb(1.0),vec3(0.83,0.59,0.35),edge);
  return mix(inside*absorption,walls,f)+0.012*studio(reflect(first,inner),0.017)
    +vec3(0.23,0.085,0.025)*edge;
}
vec3 picture(vec2 uv){
  // A missed primary ray is transparent in the landing page. Keep the
  // studio environment for refraction and metal reflections inside the glass.
  coverageH=0.0;
  vec3 eye=vec3(0.0,11.0*sin(uTilt),11.0*cos(uTilt));
  vec3 up=vec3(0.0,cos(uTilt),-sin(uTilt));
  vec3 ray=bodyH(normalize(uv.x*vec3(1.0,0.0,0.0)+uv.y*up-eye));
  eye=bodyH(eye);
  vec3 color=backdrop(ray);
  float t=8.38;
  for(int i=0;i<94;i++){
    vec3 p=eye+t*ray;
    if(t>13.6)break;
    float glass=bulb(p);
    float metal=bronze(p);
    float stepH=min(metal,glass);
    if(stepH<0.00085){
      coverageH=1.0;
      color=metal<glass?metalH(p,ray):throughH(p,ray);
      break;
    }
    t+=stepH;
  }
  // Filmic highlight roll-off and display transfer.
  vec3 x=max(color*1.05,rgb(0.0));
  return pow(clamp(x*(2.51*x+rgb(0.03))/(x*(2.43*x+rgb(0.59))+rgb(0.14)),rgb(0.0),rgb(1.0)),rgb(0.4545));
}
