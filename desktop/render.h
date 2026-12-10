#ifndef PIXEL_RENDER_H
#define PIXEL_RENDER_H
#include "world.h"
#ifdef _WIN32
#include <windows.h>
#endif
#include <GL/gl.h>
typedef struct {
    Vec eye;
    float yaw, pitch;
} Camera;
Vec forward(Camera cam);
Vec screen_ray(Camera cam, int x, int y, int width, int height);
void draw_world(Mesh *terrain, Mesh *actors, Camera cam, int width, int height, int wire);
#endif
