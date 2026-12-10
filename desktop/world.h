#ifndef PIXEL_WORLD_H
#define PIXEL_WORLD_H
#include <stdint.h>
#include <stdio.h>
typedef struct {
    float x, y, z;
} Vec;
typedef struct {
    Vec p, c;
} Vertex;
typedef struct {
    Vertex *data;
    int n, cap;
} Mesh;
enum { PALM, ARCH, COLUMN, BOULDER, RELIC, FERN, WALL, OBELISK, CRATE, TYPE_COUNT };
typedef struct {
    int type;
    float x, z, offset, yaw, size;
} Entity;
#define MAX_ENTITIES 256
typedef struct {
    uint32_t seed;
    int count;
    Entity items[MAX_ENTITIES];
} Scene;
extern const float asset_bounds[TYPE_COUNT][2];
Vec v(float x, float y, float z);
Vec plus(Vec a, Vec b);
Vec minus(Vec a, Vec b);
Vec times(Vec a, float n);
Vec unit(Vec a);
Vec cross3(Vec a, Vec b);
float dot3(Vec a, Vec b);
float land(float x, float z, uint32_t seed);
void landscape(Mesh *m, uint32_t seed);
void geometry(Mesh *m, Entity e, uint32_t seed);
void demo(Scene *s);
int save_scene(FILE *f, const Scene *s);
int read_scene(FILE *f, Scene *s);
int pick_entity(const Scene *s, Vec origin, Vec ray);
#endif
