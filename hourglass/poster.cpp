// Compile the shared GLSL math as Clang vector expressions for offline posters.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
using namespace std;
using vec2=float __attribute__((ext_vector_type(2)));
using vec3=float __attribute__((ext_vector_type(3)));
#define vec2(...) ((vec2){__VA_ARGS__})
#define vec3(...) ((vec3){__VA_ARGS__})
#define atan atan2f
float fract(float x){return x-floorf(x);}
vec3 floor(vec3 p){return __builtin_elementwise_floor(p);}
vec3 fract(vec3 p){return p-floor(p);}
vec2 abs(vec2 p){return __builtin_elementwise_abs(p);}
vec2 max(vec2 a,vec2 b){return __builtin_elementwise_max(a,b);}
vec3 max(vec3 a,vec3 b){return __builtin_elementwise_max(a,b);}
vec3 clamp(vec3 x,vec3 a,vec3 b){return __builtin_elementwise_min(max(x,a),b);}
float dot(vec2 a,vec2 b){return a.x*b.x+a.y*b.y;}
float dot(vec3 a,vec3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
template<class V> float length(V p){return sqrtf(dot(p,p));}
vec3 normalize(vec3 p){return p/max(length(p),1e-8f);}
vec3 reflect(vec3 d,vec3 n){return d-2*dot(d,n)*n;}
vec3 refract(vec3 d,vec3 n,float eta){
  float a=dot(d,n),k=1-eta*eta*(1-a*a);
  return k<0?vec3(0,0,0):eta*d-(eta*a+sqrtf(k))*n;
}
template<class V> V mix(V a,V b,float x){return a+(b-a)*x;}
float sign(float a){return (a>0)-(a<0);}
float smoothstep(float a,float b,float p){float t=clamp((p-a)/(b-a),0.f,1.f);return t*t*(3-2*t);}
vec3 pow(vec3 a,vec3 b){return vec3(powf(a.x,b.x),powf(a.y,b.y),powf(a.z,b.z));}
float uPixel,uClock,uAngle,uTilt,uBlue,uFront,uTop,uBottom;
thread_local float coverageH;
float bank,co,si;
vec3 orbitH(vec3 p){return vec3(co*p.x-si*p.y,si*p.x+co*p.y,p.z);}
vec3 unorbitH(vec3 p){return vec3(co*p.x+si*p.y,-si*p.x+co*p.y,p.z);}
vec3 cross(vec3 a,vec3 b){return a.yzx*b.zxy-a.zxy*b.yzx;}
vec3 uUp=vec3(0,1,0);
float uFlow=1.0f,uGravity=8.0f;
#include "scene.inc"
int main(int argc,char**argv){
  if(argc!=5 && argc!=6)return 1;
  const bool cutout=argc==6;
  const int channels=cutout?4:3;
  int width=atoi(argv[1]),height=atoi(argv[2]),samples=atoi(argv[3]);
  uPixel=max(5.31f/height,3.48f/width)/samples;
  FILE* params=fopen(argv[4],"r");
  vector<unsigned char> pixels(width*height*channels);
  while(fscanf(params,"%f%f%f%f%f%f%f%f%f",&uClock,&uAngle,&uTilt,&uBlue,&uFront,&uTop,&uBottom,&bank,&uFlow)==9){
    co=cosf(bank);
    si=sinf(bank);
    uUp=spinH(cutout && argv[5][0]=='r' ? vec3(-0.190809f,0.981627f,0.0f) : orbitH(vec3(0,1,0)),uAngle);
    atomic<int> row(0);
    vector<thread> workers;
    for(int i=0;i<8;i++)workers.emplace_back([&](){
      for(int y;(y=row++)<height;){
        for(int x=0;x<width;x++){
          vec3 c=rgb(0);
          float covered=0;
          for(int j=0;j<samples;j++)for(int k=0;k<samples;k++){
            vec2 uv=vec2(x+(j+0.5f)/samples-width*0.5f,height*0.5f-y-(k+0.5f)/samples);
            vec3 sampleColor=picture(uv*max(5.31f/height,3.48f/width));
            const float weight=cutout?coverageH:1.0f;
            c+=sampleColor*weight;
            covered+=weight;
          }
          const int offset=(y*width+x)*channels;
          for(int k=0;k<3;k++)pixels[offset+k]=roundf(c[k]*255/max(1.0f,covered));
          if(cutout)pixels[offset+3]=roundf(covered*255/(samples*samples));
        }
      }
    });
    for(auto &worker:workers)worker.join();
    fwrite(pixels.data(),1,pixels.size(),stdout);
  }
}
