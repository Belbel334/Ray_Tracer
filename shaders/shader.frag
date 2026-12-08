#version 460 core
out vec4 FragColor;
uniform vec2 uResolution;
uniform vec3 uCameraPos;
uniform vec3 uCameraFront;
uniform vec3 uCameraRight;
uniform vec3 uCameraUp;

struct Sphere { //hier is praktischer :) glsl kan NIET aan inheritance doen
	vec4 center_radius;
	vec4 color_light;
};
struct Disc {
	vec4 center_empty;
	vec4 dimensions_p;
	vec4 color_light;
};

layout(std430, binding = 0) readonly buffer SphereBuffer {
    Sphere spheres[];
};
layout(std430, binding = 1) readonly buffer DiscBuffer {
	Disc discs[];
};

float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

bool celshading=true; //toggle this for cel shading on or off

float HitSphere(Sphere s, vec3 ro, vec3 rd){
	vec3 center=s.center_radius.xyz;
	float radius=s.center_radius.w;
	vec3 oc=ro-center;
	float a = dot(rd, rd);
	float b = 2.0 * dot(rd, oc);
	float c = dot(oc, oc) - (radius*radius);
	float D = b * b -4.0 * a*c;

	if(D<0.0){	
		return -1.0f;
	} else {
		float t= (-b - sqrt(D)) / (2.0*a);
		if (t<0.001) {
			t= (-b + sqrt(D)) / (2.0*a);
		}
		return (t > 0.001 ) ? t : -1.0;
	}
}

float hitDisc(Disc d, vec3 ro, vec3 rd){
	vec3 center=d.center_empty.xyz;
	float innerR = d.center_empty.w;
	vec3 normal=d.dimensions_p.xyz;
	float radius=d.dimensions_p.w;
	float denom=dot(normal,rd);

	if(abs(denom) > 0.00001) {
		float t=dot(center - ro, normal)/denom;
		if(t>0.001){
			vec3 hitpos=ro+rd*t;
			vec3 v = hitpos - center;
			float distfromcent = length(v);
			if(distfromcent<innerR) {
				return -1.0f;
			}
			if(dot(v,v) <= radius*radius){
				return t;
			}
		}
			
	}
	return -1.0f;
}

void main() {
	vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
	vec3 ro = uCameraPos; //ray origin
	vec3 rd = normalize(uCameraFront+uv.x*uCameraRight+uv.y*uCameraUp); //ray direction
	vec3 light = vec3(0.0f, 0.0f, 0.0f);
	vec3 sourceLight=vec3(0.0f,0.0f,0.0f);
	float brightness =0.0f;
	float selfLight=0.0f;
	float highestL=-1e20;
	vec3 normal;
	vec3 lightDir;
	vec3 hitPos;
	vec3 shadowstart;
	float distanceSource;
	float shadowfac=0.0f;
	vec3 pixelC = vec3(0.0f,0.0f,0.0f);
	float closestT=1e20;

	for (int i=0; i<spheres.length(); i++) {
		float t = HitSphere(spheres[i], ro, rd);
		if (t>0.0 && t<closestT) {
			closestT=t;
			pixelC=spheres[i].color_light.rgb;
			light=vec3(spheres[i].color_light.w);
			sourceLight=pixelC*vec3(light);
			hitPos=ro + rd * closestT;
			normal=normalize((hitPos-spheres[i].center_radius.xyz));
			shadowstart=hitPos+ normal * 0.001;
		}
	}
	for (int i=0; i<discs.length(); i++){
		float t= hitDisc(discs[i], ro, rd);
		if(t>0.0 && t<closestT){
			closestT=t;
			pixelC=discs[i].color_light.rgb;
			light=vec3(discs[i].color_light.w);
			sourceLight=pixelC*vec3(light);

			hitPos= ro+rd*closestT;
			normal=normalize(hitPos-discs[i].center_empty.xyz)+vec3(1.0);
			lightDir=normalize(spheres[0].center_radius.xyz - hitPos);
			shadowstart=hitPos+ normal * 0.001;

		}
	}
	if (closestT >= 10000.0) { FragColor = vec4(0.0); return; }
	if (light.x > 1.1) { FragColor = vec4(pixelC, 1.0); return; }
	float numLight=0.0f;
	int samples = 64;
	for (int k = 0; k < spheres.length(); k++) {
		vec2 st = hitPos.xy / hitPos.z;
    		float rnd = random(st);
		vec3 f=vec3(1,0,0);
		if (spheres[k].color_light.w <= 1.1f){
			continue;
		} else {
			lightDir = normalize(spheres[k].center_radius.xyz - hitPos);
			vec3 tangent=normalize(cross(f,lightDir)) * spheres[k].center_radius.w ;
			vec3 bitangent=cross(lightDir,tangent);
			distanceSource=length(spheres[k].center_radius.xyz-hitPos);
			numLight++;
			for (int s = 0; s<samples; s++) {
				bool hit = false;
				float r=sqrt((float(s) + 0.5) /float(samples));
				float theta = float(s) * 2.39996 + rnd * 6.28318;
				vec3 targetPoint= spheres[k].center_radius.xyz + tangent * (cos(theta) * r) + bitangent * (sin(theta) * r);
				vec3 sampleDir = normalize(targetPoint - shadowstart);
				for (int j=0; j<spheres.length(); j++) {
					float newT=HitSphere(spheres[j],shadowstart,sampleDir);
					if (newT<distanceSource && newT > 0.0f && spheres[j].color_light.w < 1.1f){
						hit=true;
						break;
					}

				}
				if(!hit) {
					for (int j = 0; j < discs.length(); j ++) {
						float newT=hitDisc(discs[j], shadowstart, sampleDir);
					        if (newT < distanceSource && newT > 0.0f && discs[j].color_light.w < 1.1f) {
						        hit = true;
        						break;
						}
        				}
				}
				if (!hit && dot(normal, sampleDir) > 0.0) {
     					shadowfac++;
    				}
			}
		}
	}
	for (int k = 0; k< discs.length(); k++) {
		//here we go!!
	}
	shadowfac = shadowfac/(samples*max(numLight,1.0)); //dezelfde variable hergebruiken voor een ander nut! hoe efficient
	//sourceLight=pixelC*vec3(selfLight);
	if(!celshading) {
		brightness=max(dot(normal, lightDir), 0.05);
	} else{
		float diff = dot(normal, lightDir);
		if (diff > 0.6){
			brightness = 1.0;
			shadowfac*=3;
		} else if (diff > 0.2) {
			brightness = 0.7;
			shadowfac*=1.5;
		}else{
			brightness=0.10;
			shadowfac*=1.10;
		}
	}

	light=vec3(brightness*sourceLight.x,brightness*sourceLight.y,brightness*sourceLight.z);
	pixelC*=light;
	pixelC*=shadowfac;
	shadowfac=0.0f;
	if (celshading && dot(normal, -rd) < 0.25) {
		pixelC = vec3(0.0);
	}
	FragColor=vec4(pixelC, 1.0);
}
