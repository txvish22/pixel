#ifndef PIXEL_PLAYER_H
#define PIXEL_PLAYER_H
#include "world.h"
typedef struct {
    Vec position;
    float velocity;
    int grounded, collected[MAX_ENTITIES], count, total;
} Player;
void spawn(Player *p, const Scene *s);
void walk(Player *p, const Scene *s, float dx, float dz, int jump, float dt);
#endif
