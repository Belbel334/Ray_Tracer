# Ray_Tracer
a simple ray_tracer written in C++ and GLSL  
Requirements: **OpenGL 4.6 Core** and **CMAKE**   
Linux:  
`./build.sh` to build and launch.  
Windows:  
```bat
cmake -B build
cmake --build build --config Release --parallel
.\build\Release\RayTracer.exe
```

***

<img width="1920" height="1011" alt="render" src="https://github.com/user-attachments/assets/6f254aff-64d8-492b-823b-18639fb97947" />

***

## Features & To-Do (for now)
- [x] Ray-spheres and ray-discs
- [x] Lighting
- [x] Shadows (Monte Carlo)
- [x] Scene files
- [x] Multiple light sources
- [x] Cel Shading as option
- [X] Reflections, Materials(ish)
- [x] Procedural Textures
- [ ] Mesh Loading (BVH)
- [ ] Volumetric Fog/Clouds

### Scene Files (`.rtscene`)
Scenes are loaded from custom `.rtscene` text files (arbitrary extension, I just think it looks cool). You can pass a scene path in `src/main.cpp` or edit `scenes/testscene.rtscene`directly to tweak:

* **Material:** secondary rgb + reflection, third rgb + roughness, texture type, scale, seed, id
    - `M   r2 g2 b2 refl   r3 g3 b3 rough   texType texScale seed id`

* **Sphere:** center, radius, base rgb + emission, material id, extra params
    - `S   cx cy cz   radius   r g b emission   matId (and 3 unused fields that we don't pay much mind to around these parts)`

* **Disc:** center, inner radius, rotation/orientation, outer radius, base rgb + emission, material id
    - `D   cx cy cz   rIn   rotX rotY rotZ   rOut   r g b emission   matId (i'm not using the same joke twice)`

### Controls
* **`WASD` + Mouse:** Move and look around
* **`P`:** Take a picture and render to `render.png`

***

## Image gallery


| Rings interacting | Just a shot I like |
| :---: | :---: |
| ![Rings interacting](https://github.com/user-attachments/assets/b12b0cad-82b3-4e86-a154-eeb216812e22) | ![Just a shot I like](https://github.com/user-attachments/assets/5641873e-1af6-4e2c-abd2-0c539cd22470) |

| Cel shading | Just another cool shot |
| :---: | :---: |
| ![Cel shading](https://github.com/user-attachments/assets/c168b548-efd8-4b55-bb11-fe5939ed23bb) | ![Just another cool shot](https://github.com/user-attachments/assets/64f43d9b-ceae-49d9-b524-0de9c9f1ba93) |

