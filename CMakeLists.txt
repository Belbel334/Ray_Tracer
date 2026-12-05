cmake_minimum_required(VERSION 3.20)
project(RayTracer C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include(FetchContent)
set(GLFW_BUILD_DOCS OFF)
set(GLFW_BUILD_TESTS OFF)
set(GLFW_BUILD_EXAMPLES OFF)
FetchContent_Declare(glfw
  GIT_REPOSITORY https://github.com/glfw/glfw.git
  GIT_TAG 3.4)
FetchContent_Declare(glm
  GIT_REPOSITORY https://github.com/g-truc/glm.git
  GIT_TAG 1.0.1)
FetchContent_MakeAvailable(glfw glm)

find_package(OpenGL REQUIRED)

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
add_library(glad external/glad/src/gl.c)
target_include_directories(glad PUBLIC external/glad/include)

add_executable(RayTracer src/main.cpp)
target_include_directories(RayTracer PRIVATE external/stb)
target_link_libraries(RayTracer PRIVATE glad glfw OpenGL::GL glm::glm)

if(MINGW)
  target_link_options(RayTracer PRIVATE -static)  
endif()
