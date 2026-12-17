#include <iostream>
// clang-format off
#include <glad/gl.h>
#include <GLFW/glfw3.h>
// clang-format on

#include <algorithm>
#include <fstream>
#include <glm/glm.hpp>
#include <sstream>
#include <string>
#include <vector>

#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"

using namespace std;

struct SphereData {
  float cx, cy, cz, radius;
  float r, g, b, lightStrength;
  float texid, unused, unuse,
      unus; // this was really the best i can think of if someone stumbles upon
            // this and has a fix feel free to help
};

struct DiscData {
  float cx, cy, cz, e;
  float w, h, l, p;
  float r, g, b, lightStrength;
  float texid, unused, unuse, unus;
};

struct MaterialData {
  float r2, g2, b2, ref;
  float r3, g3, b3, rough;
  float type, scale, seed, texid;
};

vector<SphereData> spheres;
vector<DiscData> discs;
vector<MaterialData> mats;
const string ScenePath =
    "scenes/testscene.rtscene"; // this chooses what scene loads
                                // with a cool sounding file
                                // extension don't need to recompile
                                // for every tiny change
void loadScene(const string &filePath, vector<SphereData> &spheres,
               vector<DiscData> &discs, vector<MaterialData> &mats) {
  ifstream file(filePath);
  if (!file.is_open()) {
    cout << "Failed to open scene file: " << filePath << endl;
  }
  string line;
  while (getline(file, line)) {
    if (line.empty() || line[0] == '#')
      continue;
    char type;
    type = line[0];
    line = line.substr(1);
    istringstream iss(line);
    if (type == 'S') {
      SphereData s{};
      iss >> s.cx >> s.cy >> s.cz >> s.radius >> s.r >> s.g >> s.b >>
          s.lightStrength >> s.texid >> s.unused >> s.unuse >> s.unuse;
      spheres.push_back(s);
    } else if (type == 'D') {
      DiscData d{};
      iss >> d.cx >> d.cy >> d.cz >> d.e >> d.w >> d.h >> d.l >> d.p >> d.r >>
          d.g >> d.b >> d.lightStrength >> d.texid >> d.unused >> d.unuse >>
          d.unus;
      discs.push_back(d);
      // cout << "added: " << d.cx << d.cy << " something" << endl;
    } else if (type == 'M') {
      MaterialData m{};
      iss >> m.r2 >> m.g2 >> m.b2 >> m.ref >> m.r3 >> m.g3 >> m.b3 >> m.rough >>
          m.type >> m.scale >> m.seed >> m.texid;
      mats.push_back(m);
    }
  }
  sort(mats.begin(), mats.end(),
       [](const MaterialData &a, const MaterialData &b) {
         return a.texid < b.texid;
       });
}

const char *fragmentShaderSourcePath = "shaders/shader.frag"; // paths to
                                                              // shaders
const char *vertexShaderSourcePath = "shaders/shader.vert";

string readShaderFile(const char *filePath) {
  ifstream file(filePath);
  if (!file.is_open()) {
    cout << "Failed to open shader file: " << filePath << endl;
    return "";
  }
  stringstream buffer;
  buffer << file.rdbuf();
  return buffer.str();
}

int screenX = 1600;
int screenY = 1400;
float camX = 0.0f;
float camY = 0.0f;
float camZ = 0.0f;

glm::vec3 cameraPos = glm::vec3(0.0f, 0.0f, 3.0f);
glm::vec3 cameraFront = glm::vec3(0.0f, 0.0f, -1.0f);
glm::vec3 cameraUp = glm::vec3(0.0f, 1.0f, 0.0f);

float yaw = -90.0f;
float pitch = 0.0f;
float lastX = static_cast<float>(screenX) / 2;
float lastY = static_cast<float>(screenY) / 2;
bool firstMouse = true;

bool takeScreenshot = false;

void processInput(GLFWwindow *window) {
  float movementSpeed = 0.2f;
  glm::vec3 cameraRight =
      glm::normalize(glm::cross(cameraFront, glm::vec3(0.0f, 1.0f, 0.0f)));
  if (glfwGetKey(window, GLFW_KEY_W) == GLFW_PRESS) {
    camX += movementSpeed * cameraFront.x;
    camY += movementSpeed * cameraFront.y;
    camZ += movementSpeed * cameraFront.z;
  }
  if (glfwGetKey(window, GLFW_KEY_S) == GLFW_PRESS) {
    camX -= movementSpeed * cameraFront.x;
    camY -= movementSpeed * cameraFront.y;
    camZ -= movementSpeed * cameraFront.z;
  }
  if (glfwGetKey(window, GLFW_KEY_A) == GLFW_PRESS) {
    camX -= movementSpeed * cameraRight.x;
    camY -= movementSpeed * cameraRight.y;
    camZ -= movementSpeed * cameraRight.z;
  }
  if (glfwGetKey(window, GLFW_KEY_D) == GLFW_PRESS) {
    camX += movementSpeed * cameraRight.x;
    camY += movementSpeed * cameraRight.y;
    camZ += movementSpeed * cameraRight.z;
  }
  if (glfwGetKey(window, GLFW_KEY_ESCAPE) == GLFW_PRESS) {
    glfwSetWindowShouldClose(window, true);
  }
  if (glfwGetKey(window, GLFW_KEY_P) == GLFW_PRESS) {
    takeScreenshot = true;
  }
}

void mouse_callback(GLFWwindow *window, double xposIn, double yposIn) {
  float xpos = static_cast<float>(xposIn);
  float ypos = static_cast<float>(yposIn);

  if (firstMouse) {
    lastX = xpos;
    lastY = ypos;
    firstMouse = false;
  }

  float xoffset = xpos - lastX;

  float yoffset = lastY - ypos;
  lastX = xpos;
  lastY = ypos;

  float sensitivity = 0.1f;
  xoffset *= sensitivity;
  yoffset *= sensitivity;

  yaw += xoffset;
  pitch += yoffset;

  if (pitch > 89.0f)
    pitch = 89.0f;
  if (pitch < -89.0f)
    pitch = -89.0f;

  // Recalculate camera front vector
  glm::vec3 front;
  front.x = cos(glm::radians(yaw)) * cos(glm::radians(pitch));
  front.y = sin(glm::radians(pitch));
  front.z = sin(glm::radians(yaw)) * cos(glm::radians(pitch));
  cameraFront = glm::normalize(front);
}
int main() {
  loadScene(ScenePath, spheres, discs, mats);

  glfwInit();
  glfwWindowHint(
      GLFW_CONTEXT_VERSION_MAJOR,
      4); // just some basic setup, version and that this project uses core
  glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 6);
  glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);
  glfwWindowHintString(GLFW_X11_CLASS_NAME, "Tuff Tracer");
  glfwWindowHintString(GLFW_X11_INSTANCE_NAME, "Best Tracer ever");
  glfwWindowHintString(GLFW_WAYLAND_APP_ID, "Best Tracer ever");

  GLFWwindow *window = glfwCreateWindow(
      screenX, screenY, "Ray Tracing in a bit more than a weekend", NULL,
      NULL); // create a window and link it to var

  if (window == NULL) // window creation failed
  {
    std::cout << "Failed to create GLFW window" << std::endl;
    glfwTerminate();
    return -1;
  }

  glfwMakeContextCurrent(window); // Add window to current context
                                  //
  gladLoadGL(glfwGetProcAddress); // load glad

  glViewport(0, 0, screenX, screenY); // set viewport
  glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_DISABLED);
  glfwSetCursorPosCallback(window, mouse_callback);

  string fragmentCode = readShaderFile(fragmentShaderSourcePath);
  string vertexCode =
      readShaderFile(vertexShaderSourcePath); // get code from path
  const char *vertexShaderSource =
      vertexCode.c_str(); // convert to necessary type
  const char *fragmentShaderSource = fragmentCode.c_str();

  GLuint fragmentShader = glCreateShader(GL_FRAGMENT_SHADER); // frag shader
  glShaderSource(fragmentShader, 1, &fragmentShaderSource, NULL);
  glCompileShader(fragmentShader);

  GLuint vertexShader = glCreateShader(GL_VERTEX_SHADER); // vert shader
  glShaderSource(vertexShader, 1, &vertexShaderSource, NULL);
  glCompileShader(vertexShader);

  GLuint shaderProgram = glCreateProgram();
  glAttachShader(shaderProgram, vertexShader);
  glAttachShader(shaderProgram, fragmentShader);
  glLinkProgram(shaderProgram);

  glDeleteShader(
      vertexShader); // Dump en when theyre not needed for memory and such
  glDeleteShader(fragmentShader);

  GLint resolutionUniformLocation = glGetUniformLocation(
      shaderProgram, "uResolution"); // get uniform location
  GLint cameraPosUniformLocation = glGetUniformLocation(
      shaderProgram, "uCameraPos"); // same thing for camera

  // clang-format off


  GLuint ssbo;
  glGenBuffers(1 , &ssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, ssbo);
  glBufferData(GL_SHADER_STORAGE_BUFFER, spheres.size() * sizeof(SphereData), spheres.data(), GL_STATIC_DRAW);
  glBindBufferBase(GL_SHADER_STORAGE_BUFFER, 0, ssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, 0);

GLuint Dssbo;
  glGenBuffers(1 , &Dssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, Dssbo);
  glBufferData(GL_SHADER_STORAGE_BUFFER, discs.size() * sizeof(DiscData), discs.data(), GL_STATIC_DRAW);
  glBindBufferBase(GL_SHADER_STORAGE_BUFFER, 1, Dssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, 0);

  GLuint Mssbo;
  glGenBuffers(2, &Mssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, Mssbo);
  glBufferData(GL_SHADER_STORAGE_BUFFER, mats.size() * sizeof(MaterialData), mats.data(), GL_STATIC_DRAW);
  glBindBufferBase(GL_SHADER_STORAGE_BUFFER, 2, Mssbo);
  glBindBuffer(GL_SHADER_STORAGE_BUFFER, 0);


  GLint success;
GLchar infoLog[512];

// Check Fragment Shader Compilation
glGetShaderiv(fragmentShader, GL_COMPILE_STATUS, &success);
if (!success) {
    glGetShaderInfoLog(fragmentShader, 512, NULL, infoLog);
    cout << "ERROR::SHADER::FRAGMENT::COMPILATION_FAILED\n" << infoLog << endl;
}

  GLfloat mainScreen[] = { //cover the full screen, each corner
		-1.0f, 1.0f, 0.0f, //0
		1.0f, 1.0f, 0.0f, //1
		1.0f, -1.0f, 0.0f, //2
		-1.0f, -1.0f, 0.0f //3

  };
  GLuint screenIndices[] = {
	  0, 1, 2,
	  0, 2 ,3,
  };
  // clang-format on
  GLuint VAO, VBO, EBO;

  glGenVertexArrays(1, &VAO);
  glGenBuffers(1, &VBO);
  glGenBuffers(1, &EBO);

  glBindVertexArray(VAO);

  glBindBuffer(GL_ARRAY_BUFFER, VBO);
  glBufferData(GL_ARRAY_BUFFER, sizeof(mainScreen), mainScreen, GL_STATIC_DRAW);

  glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, EBO);
  glBufferData(GL_ELEMENT_ARRAY_BUFFER, sizeof(screenIndices), screenIndices,
               GL_STATIC_DRAW);

  glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, 3 * sizeof(float), (void *)0);
  glEnableVertexAttribArray(0);

  glBindBuffer(GL_ARRAY_BUFFER, 0);
  glBindVertexArray(0);

  while (!glfwWindowShouldClose(window)) {
    processInput(window);

    int displayWidth, displayHeight;
    glfwGetFramebufferSize(window, &displayWidth, &displayHeight);
    glViewport(0, 0, displayWidth, displayHeight);

    glClearColor(0.1f, 0.83f, 0.17f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT);

    glUseProgram(shaderProgram);

    glm::vec3 worldUp(0.0f, 1.0f, 0.0f);
    glm::vec3 cameraRight = glm::normalize(glm::cross(cameraFront, worldUp));
    glm::vec3 cameraUp = glm::normalize(glm::cross(cameraRight, cameraFront));

    glUniform2f(resolutionUniformLocation, (float)displayWidth,
                (float)displayHeight);
    glUniform3f(cameraPosUniformLocation, camX, camY, camZ);
    glBindVertexArray(VAO);
    glUniform3f(glGetUniformLocation(shaderProgram, "uCameraFront"),
                cameraFront.x, cameraFront.y, cameraFront.z);
    glUniform3f(glGetUniformLocation(shaderProgram, "uCameraRight"),
                cameraRight.x, cameraRight.y, cameraRight.z);
    glUniform3f(glGetUniformLocation(shaderProgram, "uCameraUp"), cameraUp.x,
                cameraUp.y, cameraUp.z);

    glDrawElements(GL_TRIANGLES, 6, GL_UNSIGNED_INT, 0);
    if (takeScreenshot) {
      takeScreenshot = false;
      int w, h;
      glfwGetFramebufferSize(window, &w, &h);
      vector<unsigned char> pixels(w * h * 3);
      glPixelStorei(GL_PACK_ALIGNMENT, 1);
      glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, pixels.data());
      stbi_flip_vertically_on_write(1);
      stbi_write_png("render.png", w, h, 3, pixels.data(), w * 3);
    }
    glfwSwapBuffers(window);
    glfwPollEvents();
  }

  glDeleteBuffers(1, &ssbo);
  glDeleteVertexArrays(1, &VAO);
  glDeleteBuffers(1, &VBO);
  glDeleteProgram(shaderProgram);
  glfwDestroyWindow(window);
  glfwTerminate();
  return 0;
}
