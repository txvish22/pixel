#ifndef PIXEL_LIGHTING_H
#define PIXEL_LIGHTING_H
#include "render.h"
void lighting_prepare(const Mesh *ground, const Mesh *actors);
void lighting_begin(Camera camera);
void lighting_end(void);
void lighting_dirty(void);
#endif
