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
	vec4 TextureId;
};
struct Disc {
	vec4 center_empty;
	vec4 dimensions_p;
	vec4 color_light;
	vec4 TextureId;
};

struct Mat {
	vec4 secColor_refle;
	vec4 tertCol_rough;
	vec4 TextureInfo;
};


layout(std430, binding = 0) readonly buffer SphereBuffer {
	Sphere spheres[];
};
layout(std430, binding = 1) readonly buffer DiscBuffer {
	Disc discs[];
};

layout(std430, binding = 2) readonly buffer MatsBuffer {
	Mat mats[];
};

float random(vec2 st) {
	return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

float ringtexture(vec2 st,float scale) {
	float r= st.x * scale;

	float b1 = sin(r *3.0) * 0.5 + 0.5;
	float b2 = sin(r * 11.0 + 1.5) * 0.5 + 0.5;
	return mix(b1, b2, 0.35);
}

vec3 getDiscNormal(Disc d) {
	vec3 r = radians(d.dimensions_p.xyz);

	vec3 n = vec3(0.0, 1.0, 0.0);

	n = vec3(n.x, n.y * cos(r.x) - n.z * sin(r.x), n.y * sin(r.x) + n.z * cos(r.x));
	n = vec3(n.x * cos(r.y) + n.z * sin(r.y), n.y, -n.x * sin(r.y) + n.z * cos(r.y));
	n = vec3(n.x * cos(r.z) - n.y * sin(r.z), n.x * sin(r.z) + n.y * cos(r.z), n.z);

	return normalize(n);
}


bool celshading=false; //toggle this for cel shading on or off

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

vec3 CalcLight(vec3 lightColor, vec3 normal, vec3 lightDir, float dist, float shadowfac){
	float diff = dot(normal, lightDir);
	float brightness = 0.0;
	//sourceLight=pixelC*vec3(selfLight);
	if(!celshading) {
		brightness=max(diff, 0.05);
	} else{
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

	float atten = 1.0 / (1.0 + 0.01 * dist* dist);
	return lightColor * brightness * shadowfac * atten;
}

void main() {
	vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
	vec3 ro = uCameraPos; //ray origin
	vec3 rd = normalize(uCameraFront+uv.x*uCameraRight+uv.y*uCameraUp); //ray direction
	vec3 light = vec3(0.0f, 0.0f, 0.0f);
	vec3 sourceLight=vec3(0.0f,0.0f,0.0f);
	float brightness =0.01f;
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
	vec3 totalLight = vec3(0.01);
	bool sphere=false;
	int maxBounces=3;
	vec3 throughput=vec3(1.0);
	vec3 finalC = vec3(0.0);
	int hitidx;
	for(int b=0; b<maxBounces;b++){
		light=vec3(0.0f);
		sourceLight=vec3(0.0f);
		brightness=0.1f;
		selfLight=0.0f;
		highestL=-1e20;
		shadowfac=0.0f;
		closestT=1e20;
		totalLight=vec3(0.01f);
		for (int i=0; i<spheres.length(); i++) {
			float t = HitSphere(spheres[i], ro, rd);
			if (t>0.0 && t<closestT) {
				sphere=true;
				closestT=t;
				pixelC=spheres[i].color_light.rgb;
				light=vec3(spheres[i].color_light.w);
				sourceLight=pixelC*vec3(light);
				hitPos=ro + rd * closestT;
				float texid = spheres[i].TextureId.x;
				int matIdx = int(texid) - 1;
				int textype=int(mats[matIdx].TextureInfo.x);
				hitidx=matIdx;
				if(textype== 1) {
					vec2 st = normalize(hitPos - spheres[i].center_radius.xyz).xy;
					float scale = mats[matIdx].TextureInfo.y;
					float rnd = ringtexture(st/6, scale);
					vec3 col2=mats[matIdx].secColor_refle.xyz;
					pixelC=mix(pixelC, col2, rnd);
				} else if (textype==2) {
					vec3 norm = normalize(hitPos-spheres[i].center_radius.xyz);
					float scale = mats[matIdx].TextureInfo.y;
					float seed = mats[matIdx].TextureInfo.z;

					vec3 p = norm * scale + vec3(seed * 2.17);
					float n = sin(p.x + sin(p.y * 1.5 + p.z)) * cos(p.y + cos(p.z * 1.7 - p.x));

					n = n * 0.35 + 0.5;

					vec3 ch1= pixelC;
					vec3 ch2=mats[matIdx].secColor_refle.xyz;
					vec3 ch3=mats[matIdx].tertCol_rough.xyz;

					pixelC=mix(ch1, ch2, smoothstep(0.43, 0.55, n));
					pixelC=mix(pixelC, ch3, smoothstep(0.75, 0.84, abs(norm.y)));

				} else if (textype==3) {
					vec3 norm = normalize(hitPos-spheres[i].center_radius.xyz);
					float scale = mats[matIdx].TextureInfo.y;
					float seed = mats[matIdx].TextureInfo.z;

					vec3 p = norm * scale + vec3(seed * 2.17);
					float n = sin(p.x + sin(p.y * 1.5 + p.z)) * cos(p.y + cos(p.z * 1.7 - p.x));

					n = n * 0.35 + 0.5;

					vec3 ch1= pixelC;
					vec3 ch2=mats[matIdx].secColor_refle.xyz;
					vec3 ch3=mats[matIdx].tertCol_rough.xyz;

					pixelC=mix(ch1, ch2, n);
					pixelC=mix(pixelC, ch2, abs(norm));


				}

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
				normal=getDiscNormal(discs[i]);
				float texid=discs[i].TextureId.x;
				hitidx = int(texid) - 1;
				if(texid == 1 && int(mats[int(texid)-1].TextureInfo.w)==int(texid)){
					vec2 st = vec2(length(hitPos - discs[i].center_empty.xyz), 0.0);
					float scale = mats[int(texid)-1].TextureInfo.y;
					float rnd = ringtexture(st/6, scale);
					vec3 col2=mats[int(texid)-1].secColor_refle.xyz;
					pixelC=mix(pixelC, col2, rnd);
				}

				if (dot(normal, rd) > 0.0) {
					normal = -normal;
				}
				lightDir=normalize(spheres[0].center_radius.xyz - hitPos);
				shadowstart=hitPos+ normal * 0.001;
			}
		}
		if (closestT >= 10000.0) { break; }
		if (light.x > 1.1) { finalC += throughput * pixelC;; break; }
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
				totalLight += CalcLight(spheres[k].color_light.rgb, normal, lightDir, distanceSource, shadowfac / float(samples)*max(numLight,1.0)) * 1.3; //multiply by 1.3 because it looks a bit better in my personal professional opinion
				shadowfac=0.0f;
			}
		}
		for (int k = 0; k< discs.length(); k++) {
			vec2 st = hitPos.xy / hitPos.z;
			float rnd = random(st);
			vec3 crossed = vec3(0.0);
			if(discs[k].color_light.w <= 1.1f) {
				continue;
			} else {
				vec3 Dnormal = normalize(discs[k].dimensions_p.xyz);
				if(abs(Dnormal).y > 0.85){
					crossed=normalize(cross(Dnormal, vec3(1.0,0.0,0.0)));
				}
				else {
					crossed=normalize(cross(Dnormal, vec3(0.0,1.0,0.0)));
				}
				vec3 bitangent = cross(Dnormal, crossed);
				vec3 avgDir=vec3(0.0);
				float avgDist=0.0f;

				for (int s =0; s < samples; s++) {
					bool hit=false;
					float u=(float(s) + 0.5) /float(samples);
					float r =sqrt(mix(discs[k].center_empty.w*discs[k].center_empty.w, discs[k].dimensions_p.w*discs[k].dimensions_p.w, u));
					float theta = float(s) * 2.39996 + rnd * 6.28318;
					vec3 targetPoint = discs[k].center_empty.xyz + (crossed * (cos(theta) * r)) + (bitangent * (sin(theta) * r));
					vec3 sampleDir = normalize(targetPoint - shadowstart);
					float sampleDist = length(targetPoint - shadowstart);
					for (int j=0; j<spheres.length(); j++) {
						float newT=HitSphere(spheres[j],shadowstart,sampleDir);
						if (newT < sampleDist && newT > 0.0f && spheres[j].color_light.w < 1.1f){
							hit=true;
							break;
						}

					}
					if(!hit) {
						for (int j = 0; j < discs.length(); j ++) {
							float newT=hitDisc(discs[j], shadowstart, sampleDir);
							if (newT < sampleDist && newT > 0.0f && discs[j].color_light.w < 1.1f) {
								hit = true;
								break;
							}
						}
					}
					if (!hit && dot(normal, sampleDir) > 0.0) {
						shadowfac++;
						avgDir+=sampleDir;
						avgDist+=sampleDist;
					}

				}
				if(shadowfac>0.0){
					avgDir = avgDir / max(1.0, shadowfac);
					avgDist = avgDist / max(1.0, shadowfac);
					avgDir=normalize(avgDir);
					totalLight += CalcLight(discs[k].color_light.rgb*discs[k].color_light.w, normal, avgDir, avgDist, shadowfac / float(samples)) * 1.3;
				}
				shadowfac=0.0f;
			}
		}
	float refl=mats[hitidx].secColor_refle.a;
	pixelC*=totalLight;
	finalC+=(1.0-refl) * throughput * pixelC;
	if(refl<=0.0){
		break;
	}
	ro=hitPos+normal*0.0001;
	rd=reflect(rd, normal);
	throughput *= refl;
	}
	pixelC=finalC;

	light=vec3(brightness*sourceLight.x,brightness*sourceLight.y,brightness*sourceLight.z);
	shadowfac=0.0f;
	if (  celshading && dot(normal, -rd) < 0.25) {
		pixelC = vec3(0.0);
	}
	FragColor=vec4(pixelC, 1.0);
}
