#include "player.h"
#include <math.h>
#include <string.h>
static int blocked(const Scene *s, Vec eye) {
    for (int i = 0; i < s->count; i++) {
        Entity e = s->items[i];
        if (e.type == RELIC || e.type == FERN)
            continue;
        float y = (eye.y - land(e.x, e.z, s->seed) - e.offset) / e.size;
        float height = asset_bounds[e.type][1];
        if (y < 0 || y - 1.58f / e.size > height)
            continue;
        float dx = eye.x - e.x, dz = eye.z - e.z, angle = e.yaw * .017453293f;
        if (e.type == ARCH || e.type == WALL) {
            float local = (dx * cosf(angle) + dz * sinf(angle)) / e.size;
            float depth = fabsf(-dx * sinf(angle) + dz * cosf(angle)) / e.size;
            if (e.type == WALL) {
                if (depth < .37f + .25f / e.size && fabsf(local) < 2.02f + .25f / e.size)
                    return 1;
                continue;
            }
            if (depth < .8f + .25f / e.size && (fabsf(fabsf(local) - 1.9f) < .59f + .25f / e.size ||
                                                (y > 4.13f && fabsf(local) < 2.7f)))
                return 1;
        } else {
            float r = (e.type == COLUMN ? .7f : e.type == PALM ? .34f : 1.f) * e.size + .25f;
            if (dx * dx + dz * dz < r * r)
                return 1;
        }
    }
    return 0;
}
void spawn(Player *p, const Scene *s) {
    memset(p, 0, sizeof *p);
    p->position = v(0, land(0, 8, s->seed) + 1.65f, 8);
    p->grounded = 1;
    for (int i = 0; i < s->count; i++)
        p->total += s->items[i].type == RELIC;
}
void walk(Player *p, const Scene *s, float dx, float dz, int jump, float dt) {
    if (!(dt > 0) || !isfinite(dt))
        return;
    dt = fminf(dt, .06f);
    Vec pos = p->position, next = pos;
    next.x = fminf(36, fmaxf(-36, pos.x + dx));
    if (!blocked(s, next))
        pos = next;
    next = pos;
    next.z = fminf(32, fmaxf(-63, pos.z + dz));
    if (!blocked(s, next))
        pos = next;
    if (p->grounded && jump) {
        p->velocity = 6.4f;
        p->grounded = 0;
    }
    p->velocity -= 16 * dt;
    pos.y += p->velocity * dt;
    float floor = land(pos.x, pos.z, s->seed) + 1.65f;
    if (pos.y <= floor) {
        pos.y = floor;
        p->velocity = 0;
        p->grounded = 1;
    } else
        p->grounded = 0;
    p->position = pos;
    for (int i = 0; i < s->count; i++) {
        Entity e = s->items[i];
        if (e.type != RELIC || p->collected[i])
            continue;
        Vec delta = minus(pos, v(e.x, land(e.x, e.z, s->seed) + e.offset + e.size, e.z));
        if (dot3(delta, delta) < 2.6f) {
            p->collected[i] = 1;
            p->count++;
        }
    }
}
