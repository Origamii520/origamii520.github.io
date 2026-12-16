// XQ uses one batch of rigid pieces. Each vertex addresses the moving joint
// it belongs to. The same batch is used for the depth and colour passes.
export function bodyVertex(joints: number, depth = false) {
  return `#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in float joint;
 uniform mat4 world[${joints}], view;
 ${
   depth
     ? ""
     : `
 layout(location=2) in vec3 normal;
 layout(location=3) in vec3 colour;
 layout(location=4) in vec2 finish;
 out vec3 point, n, base;
 out vec2 surface;`
 }
 void main(){
   mat4 model=world[int(joint)];
   vec4 p=model*vec4(position,1.);
   gl_Position=view*p;
   ${
     depth
       ? ""
       : `
   point=p.xyz;
   n=transpose(inverse(mat3(model)))*normal;
   base=colour;
   surface=finish;`
   }
 }`;
}

export const depthFragment = `#version 300 es
precision highp float;
void main(){}`;

export const enamelFragment = (compact: boolean) => `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 point, n, base;
in vec2 surface;
out vec4 pixel;
uniform sampler2DShadow shadow;
uniform mat4 light;
uniform float night;
const vec3 key=vec3(-.431, .737, .522);
const vec3 rim=vec3(.243,.174,-.954);

float visibility(vec3 normal){
 vec3 uv=(light*vec4(point+normal*.013,1.)).xyz*.5+.5;
 ${
   compact
     ? "return texture(shadow,uv+vec3(0.,0.,-.0011));"
     : `
 float result=0.;
 // Each tap is a bilinearly filtered depth comparison.
 for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
  result+=texture(shadow,uv+vec3(vec2(i,j)*.0036,-.00085));
 }
 return result/9.;`
 }
}

float lamp(vec3 r,vec3 dir,float focus){
 return pow(max(dot(r,normalize(dir)),0.),focus);
}

void main(){
 if(surface.x==0.){pixel=vec4(base,1.);return;}
 vec3 N=normalize(n);
 vec3 V=normalize(vec3(0.,3.46,13.6)-point);
 vec3 R=reflect(-V,N);
 float fresnel=pow(1.-max(0.,dot(N,V)),4.);
 float rough=surface.x;
 float metal=surface.y;
 float lambert=max(dot(N,key),0.);
 float shade=lambert>0.?visibility(N):0.;
 float sky=.5+.5*N.y;
 float edge=max(0.,dot(N,rim));
 vec3 cool=mix(vec3(.8,.88,1.),vec3(.27,.61,1.),night);
 vec3 warm=mix(vec3(1.,.963,.905),vec3(.84,.92,1.),night);
 vec3 white=mix(vec3(1.),vec3(.88,.925,1.),night);
 vec3 fill=mix(vec3(.47,.465,.48),vec3(.69,.70,.73),sky);
 fill*=white*mix(1.,.79,night);
 vec3 diffuse=fill+warm*lambert*shade*mix(.55,.44,night)
                  +cool*edge*mix(.78,1.28,night);
 float exponent=3./(rough*rough);
 // Soft studio lights and a narrow blue rim define the curved shell.
 float soft=lamp(R,vec3(-.74,.83,.64),exponent*.42)
          +.8*lamp(R,vec3(.83,.74,.63),exponent*.7)
          +.6*lamp(R,vec3(.10,.92,-.24),exponent*.42);
 float glint=lamp(R,key,exponent*2.)*shade;
 float floorLight=lamp(R,vec3(.2,-1.,.1),5.);
 float panel=lamp(R,vec3(-.11,.335,1.),exponent*1.74);
 vec3 spec=white*(soft*.72+glint*.88+floorLight*.012+panel*.89)*pow(1.-rough,2.)
           +cool*lamp(R,rim,exponent)*.39;
 vec3 linear=pow(base,vec3(2.2))*diffuse*(1.-metal*.39);
 linear+=spec*(.46+metal*.54);
 linear+=cool*fresnel*(.085+.39*edge+.06*night);
 linear+=white*.002*max(N.y,0.);
 vec3 srgb=pow(max(linear,vec3(0.)),vec3(.454545));
 // Roll highlights off toward white without clipping the porcelain highlights.
 vec3 high=max(srgb-.885,0.);
 pixel=vec4(min(srgb,vec3(.885))+high/(1.+high*6.5),1.);
}`;

export const decalVertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
uniform mat4 view, model;
out vec2 coords;
void main(){
 gl_Position=view*model*vec4(position,1.);
 coords=uv;
}`;
export const decalFragment = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec4 tint;
in vec2 coords;
out vec4 pixel;
void main(){pixel=texture(image,coords)*tint;}`;
