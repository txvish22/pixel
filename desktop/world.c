#include "world.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>
const float asset_bounds[TYPE_COUNT][2] = {
    {2.4f, 7}, {2.9f, 5}, {.9f, 3.1f}, {1.15f, 1.2f}, {.4f, 1.7f},
    {1.15f, .7f}, {2.2f, 1.6f}, {.85f, 4}, {.95f, 1.25f}
};
Vec v(float x, float y, float z) { return (Vec){x, y, z}; }
Vec plus(Vec a, Vec b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
Vec minus(Vec a, Vec b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
Vec times(Vec a, float n) { return v(a.x * n, a.y * n, a.z * n); }
float dot3(Vec a, Vec b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
Vec unit(Vec a) {
    float n = sqrtf(dot3(a, a));
    return times(a, n > 0 ? 1 / n : 0);
}
Vec cross3(Vec a, Vec b) {
    return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}
static float sat(float x) { return fminf(1, fmaxf(0, x)); }
static float lerp(float a, float b, float t) { return a + (b - a) * t; }
static Vec mix(Vec a, Vec b, float t) { return plus(times(a, 1 - t), times(b, t)); }
static uint32_t hash(uint32_t a) {
    a ^= a >> 16;
    a *= 0x7feb352dU;
    a ^= a >> 15;
    a *= 0x846ca68bU;
    return a ^ (a >> 16);
}
static float random_at(int x, int z, uint32_t seed) {
    return (hash((uint32_t)x * 123457U + (uint32_t)z * 17581U + seed) & 65535) / 65535.f;
}
static float noise(float x, float z, uint32_t seed) {
    int a = (int)floorf(x), b = (int)floorf(z);
    float u = x - a, w = z - b;
    u = u * u * (3 - 2 * u);
    w = w * w * (3 - 2 * w);
    return lerp(lerp(random_at(a, b, seed), random_at(a + 1, b, seed), u),
                lerp(random_at(a, b + 1, seed), random_at(a + 1, b + 1, seed), u), w);
}
float land(float x, float z, uint32_t seed) {
    float ravine = fabsf(x - 3 * sinf(z * .09f)), walls = sat((ravine - 10) / 13);
    float valley = 1.05f * noise(x * .14f, z * .14f, seed) - .65f;
    return valley + walls * walls * (13 + 24 * noise(x * .1f, z * .071f, seed + 1)) +
           walls * 2 * noise(x * .61f, z * .55f, seed + 5) -
           2.3f * expf(-powf((x - 5 - 2 * sinf(z * .10f)) / 2.3f, 2));
}
static void tri(Mesh *m, Vec a, Vec b, Vec c, Vec color) {
    if (m->n + 3 > m->cap) {
        int cap = m->cap ? m->cap * 2 : 4096;
        Vertex *p = realloc(m->data, (size_t)cap * sizeof *p);
        if (!p)
            abort();
        m->cap = cap;
        m->data = p;
    }
    Vec n = unit(cross3(minus(b, a), minus(c, a)));
    float light = .55f + .48f * fmaxf(0, dot3(n, v(-.43f, .82f, .38f))) + .09f * fmaxf(0, n.y);
    color = times(color, light);
    m->data[m->n++] = (Vertex){a, color};
    m->data[m->n++] = (Vertex){b, color};
    m->data[m->n++] = (Vertex){c, color};
}
static void quad(Mesh *m, Vec a, Vec b, Vec c, Vec d, Vec col) {
    tri(m, a, b, c, col);
    tri(m, a, c, d, col);
}
static void prism(Mesh *m, Vec base, Vec top, float r, float rt, int count, float angle, Vec col) {
    for (int i = 0; i < count; i++) {
        float a = angle + i * 6.283185f / count, b = a + 6.283185f / count;
        Vec p = v(cosf(a), 0, sinf(a)), q = v(cosf(b), 0, sinf(b));
        Vec lo = plus(base, times(p, r)), hi = plus(top, times(p, rt)),
            next = plus(top, times(q, rt));
        quad(m, lo, hi, next, plus(base, times(q, r)), times(col, .94f + .06f * sinf(i * 14.f)));
        tri(m, top, next, hi, col);
    }
}
static void masonry(Mesh *m, Vec center, float w, float h, float d, float angle, Vec col) {
    Vec a = times(v(cosf(angle), 0, sinf(angle)), w * .5f),
        b = times(v(-sinf(angle), 0, cosf(angle)), d * .5f);
    Vec corners[] = {minus(minus(center, a), b), minus(plus(center, a), b),
                     plus(plus(center, a), b), plus(minus(center, a), b)};
    Vec up = v(0, h, 0);
    for (int i = 0; i < 4; i++) {
        Vec p = corners[i], q = corners[(i + 1) % 4];
        quad(m, p, plus(p, up), plus(q, up), q, col);
    }
    quad(m, plus(corners[3], up), plus(corners[2], up), plus(corners[1], up), plus(corners[0], up),
         mix(col, v(.31, .39, .18), .26));
}
static void palm(Mesh *m, Vec p, float s, float az) {
    Vec end = p;
    for (int i = 0; i < 12; i++) {
        float f = (i + 1) / 12.f;
        Vec next = plus(p, times(v(1.5f * f * f * cosf(az), 7 * f, 1.5f * f * f * sinf(az)), s));
        prism(m, end, next, s * (.29f - .13f * i / 12.f), s * (.27f - .13f * f), 8, 0,
              v(.34, .29, .19));
        end = next;
    }
    for (int leaf = 0; leaf < 16; leaf++) {
        float a = az + leaf * 2.39996f, len = (3.2f + .7f * cosf(leaf)) * s;
        Vec along = v(cosf(a), 0, sinf(a)), side = v(-sinf(a), 0, cosf(a));
        for (int i = 0; i < 12; i++) {
            float t = i / 12.f, u = (i + 1) / 12.f;
            Vec stem =
                plus(end, plus(times(along, len * t), v(0, s * (3.6f * t - 4.1f * t * t), 0)));
            Vec tip =
                plus(end, plus(times(along, len * u), v(0, s * (3.6f * u - 4.1f * u * u), 0)));
            Vec col = mix(v(.075, .22, .095), v(.36, .51, .16), .42f + .38f * sinf(a + 1.5f * t));
            for (int sign = -1; sign <= 1; sign += 2) {
                float w = s * (.13f + .56f * sinf(3.14159f * u));
                Vec edge = plus(tip, plus(times(side, w * sign),
                                          plus(times(along, .25f * s), v(0, -.46f * w, 0))));
                tri(m, stem, tip, edge, col);
            }
        }
    }
}
static void fern(Mesh *m, Vec foot, float size, float angle);

void geometry(Mesh *m, Entity e, uint32_t seed) {
    Vec p = v(e.x, land(e.x, e.z, seed) + e.offset, e.z);
    float s = e.size, a = e.yaw * .017453293f;
    Vec rock = v(.48, .47, .38), axis = v(cosf(a), 0, sinf(a));
    if (e.type == FERN) {
        fern(m, p, s, a);
        return;
    }
    if (e.type == WALL) {
        for (int row = 0; row < 3; row++)
            for (int block = -1; block <= 1; block++) {
                Vec center = plus(p, plus(times(axis, block * 1.36f * s), v(0, row * .54f * s, 0)));
                masonry(m, center, 1.32f * s, .51f * s, .74f * s, a, times(rock, 1 - .08f * row));
            }
        return;
    }
    if (e.type == OBELISK) {
        masonry(m, p, 1.2f * s, .32f * s, 1.2f * s, a, rock);
        Vec base = plus(p, v(0, .32f * s, 0));
        Vec shoulder = plus(p, v(0, 3.45f * s, 0));
        prism(m, base, shoulder, .58f * s, .24f * s, 4, a, rock);
        prism(m, shoulder, plus(p, v(0, 4 * s, 0)), .24f * s, 0, 4, a, v(.76f, .61f, .29f));
        return;
    }
    if (e.type == CRATE) {
        masonry(m, p, 1.28f * s, 1.16f * s, 1.28f * s, a, v(.33f, .20f, .11f));
        masonry(m, plus(p, v(0, 1.16f * s, 0)), 1.36f * s, .09f * s, 1.36f * s, a, v(.57f, .38f, .19f));
        return;
    }
    if (e.type == PALM) {
        palm(m, p, s, a);
        return;
    }
    if (e.type == RELIC) {
        Vec mid = plus(p, v(0, 1.1 * s, 0));
        prism(m, plus(p, v(0, .55 * s, 0)), mid, 0, .35 * s, 6, a, v(1, .61, .11));
        prism(m, mid, plus(p, v(0, 1.7 * s, 0)), .35 * s, 0, 6, a, v(1, .82, .36));
        return;
    }
    if (e.type == BOULDER) {
        prism(m, p, plus(p, v(.15 * s, 1.2 * s, 0)), 1.1 * s, .65 * s, 7, a, rock);
        return;
    }
    if (e.type == COLUMN) {
        for (int j = 0; j < 6; j++) {
            Vec b = plus(p, v(0, j * .51f * s, 0));
            prism(m, b, plus(b, v(0, .5 * s, 0)), s * (j == 0 ? .92 : .65), s * .68, 8, a, rock);
        }
        return;
    }
    for (int side = -1; side <= 1; side += 2) {
        Vec base = plus(p, times(axis, side * 1.9f * s));
        for (int j = 0; j < 7; j++) {
            float w = (j == 0 || j == 6) ? 1.45f : 1.05f;
            masonry(m, plus(base, v(0, j * .59f * s, 0)), w * s, .57f * s, 1.6f * s,
                    a + .014f * sinf(j * 5), times(rock, .82f + .16f * cosf(j)));
        }
    }
    for (int j = 0; j < 2; j++)
        masonry(m, plus(p, v(0, (4.13f + j * .41f) * s, 0)), (5.35f + j * .3f) * s, .39f * s,
                1.85f * s, a, rock);
}
static void fern(Mesh *m, Vec foot, float size, float angle) {
    for (int i = 0; i < 8; i++) {
        float a = angle + i * 2.40f, len = size * (.74f + .24f * sinf(i));
        Vec dir = v(cosf(a), 0, sinf(a)), side = v(-sinf(a), 0, cosf(a));
        for (int j = 0; j < 7; j++) {
            float t = j / 7.f, u = (j + 1) / 7.f;
            Vec root = plus(foot, plus(times(dir, len * t), v(0, len * (1.6f * t - t * t), 0)));
            Vec stem = plus(foot, plus(times(dir, len * u), v(0, len * (1.6f * u - u * u), 0)));
            for (int sign = -1; sign <= 1; sign += 2) {
                Vec tip = plus(stem, times(side, sign * len * .19f * sinf(3.13f * u)));
                tri(m, root, stem, tip,
                    mix(v(.09, .22, .08), v(.39, .54, .16), .4f + .3f * cosf(a + t)));
            }
        }
    }
}
static void ruins(Mesh *m, uint32_t seed) {
    for (int side = -1; side <= 1; side += 2)
        for (int i = 0; i < 24; i++) {
            float z = 9 - i * 1.6f, x = side * (6.5f + 1.3f * sinf(z * .13f));
            int courses = (int)(1 + 4 * noise(i * .33f, side, seed));
            if (i % 9 == 3)
                continue;
            for (int row = 0; row < courses; row++) {
                float bz = z + ((row & 1) ? .52f : 0),
                      shade = .83f + .22f * random_at(i, row, seed);
                Vec p = v(x, land(x, bz, seed) + row * .46f - .18f, bz);
                masonry(m, p, 1.1, .445f, 1.55f, .04f * sinf(i + row),
                        times(v(.40, .415, .33), shade));
                if (row == courses - 1 && i % 3 == 0)
                    fern(m, plus(p, v(0, .44f, 0)), .8f, i);
            }
        }
    for (int i = 0; i < 165; i++) {
        float x = lerp(-14, 14, random_at(i, 11, seed)), z = lerp(-41, 16, random_at(i, 21, seed)),
              y = land(x, z, seed);
        if (fabsf(x - 1.6f * sinf(z * .22f)) > 1.7f && y > -.7f)
            fern(m, v(x, y, z), .6f + 1.1f * random_at(i, 3, seed), i);
    }
    for (int i = 0; i < 6; i++) {
        float w = 13 - i * 1.55f;
        masonry(m, v(-6, land(-6, -41, seed) + i * .75f, -41), w, .74f, w, 0, v(.52, .49, .39));
    }
    for (int i = 0; i < 18; i++) {
        float z = 6 - i * 1.55f, x = 1.6f * sinf(z * .22f);
        masonry(m, v(x, land(x, z, seed) - .1f, z), 1.35f + .7f * random_at(i, 1, seed), .19f, .8f,
                i * .011f, v(.51, .49, .39));
    }
}
void landscape(Mesh *m, uint32_t seed) {
    ruins(m, seed);
    const float step = .7f;
    for (int j = -96; j < 50; j++)
        for (int i = -55; i < 55; i++) {
            float x = i * step, z = j * step;
            Vec a = v(x, land(x, z, seed), z), b = v(x + step, land(x + step, z, seed), z),
                c = v(x + step, land(x + step, z + step, seed), z + step),
                d = v(x, land(x, z + step, seed), z + step);
            float slope = fabsf(a.y - c.y) + fabsf(b.y - d.y),
                  speckle = noise(x * .8f, z * .8f, seed + 9);
            Vec soil = mix(v(.14, .22, .12), v(.43, .43, .23), speckle);
            float path = expf(-powf((x - 1.6f * sinf(z * .22f)) / 2.4f, 2));
            soil = mix(soil, v(.51, .455, .32), path * .82f);
            Vec col =
                mix(soil, mix(v(.25, .26, .235), v(.54, .52, .44), speckle), sat(slope * 1.25f));
            quad(m, a, d, c, b, col);
            if (a.y < -.76f) {
                float h = -.71f;
                Vec water = mix(v(.12, .35, .31), v(.40, .57, .48), .32f + .2f * sinf(z * 5 + x));
                quad(m, v(x, h, z), v(x, h, z + step), v(x + step, h, z + step), v(x + step, h, z),
                     water);
            }
            if (path < .65f && slope < 1.8f && a.y > -.65 && random_at(i, j, seed) > .38) {
                for (int k = 0; k < 5; k++) {
                    float f = random_at(i + k, j, seed + 18);
                    Vec foot = plus(a, v(f * .26, 0, f * .22));
                    tri(m, foot, plus(foot, v(.06, 0, .01)),
                        plus(foot, v(.32f * cosf(k * 2), .15f + .34f * f, .29f * sinf(k * 2))),
                        mix(v(.12, .29, .095), v(.45, .53, .18), f));
                }
            }
        }
    for (int i = 0; i < 130; i++) {
        float x = lerp(-31, 31, random_at(i, 1, seed)), z = lerp(-60, 24, random_at(i, 2, seed));
        if (fabsf(x) > 9 && land(x, z, seed) > -.65)
            palm(m, v(x, land(x, z, seed), z), .8f + .62f * random_at(i, 3, seed), i * 2.4f);
    }
}
void demo(Scene *s) {
    memset(s, 0, sizeof *s);
    s->seed = 1973;
    Entity fixed[] = {{ARCH, 0, -8, 0, 9, 1.35},    {ARCH, -1, -22, 0, -6, 1},
                      {COLUMN, -4, -1, 0, 20, 1.1}, {COLUMN, 3, -3, 0, 10, .8},
                      {PALM, -7, 1, 0, 23, 1.15},   {PALM, 8, -9, 0, 143, 1.35},
                      {PALM, -7, -15, 0, 72, 1.5},  {RELIC, 0, 1, 0, 0, 1},
                      {RELIC, 0, -8, 0, 0, 1},      {RELIC, -1, -21, 0, 0, 1}};
    s->count = sizeof fixed / sizeof *fixed;
    memcpy(s->items, fixed, sizeof fixed);
}
int save_scene(FILE *f, const Scene *s) {
    if (!f || fprintf(f, "PIXEL_SCENE 1\n%u %d\n", s->seed, s->count) < 0)
        return 0;
    for (int i = 0; i < s->count; i++) {
        Entity e = s->items[i];
        if (fprintf(f, "%d %.9g %.9g %.9g %.9g %.9g\n", e.type, e.x, e.z, e.offset, e.yaw, e.size) <
            0)
            return 0;
    }
    return !ferror(f);
}
int read_scene(FILE *f, Scene *out) {
    Scene s = {0};
    char token[24];
    int version;
    if (!f || fscanf(f, "%23s%d", token, &version) != 2 || strcmp(token, "PIXEL_SCENE") ||
        version != 1 || fscanf(f, "%u%d", &s.seed, &s.count) != 2 || s.count < 0 ||
        s.count > MAX_ENTITIES)
        return 0;
    for (int i = 0; i < s.count; i++) {
        Entity *e = &s.items[i];
        if (fscanf(f, "%d%f%f%f%f%f", &e->type, &e->x, &e->z, &e->offset, &e->yaw, &e->size) != 6 ||
            e->type < 0 || e->type >= TYPE_COUNT ||
            !(fabsf(e->x) <= 36 && fabsf(e->z) <= 64 && fabsf(e->offset) <= 40 &&
              fabsf(e->yaw) <= 360 && e->size >= .1 && e->size <= 6))
            return 0;
    }
    *out = s;
    return 1;
}
int pick_entity(const Scene *s, Vec origin, Vec ray) {
    float best = 1e9f;
    int id = -1;
    for (int i = 0; i < s->count; i++) {
        Entity e = s->items[i];
        float base = land(e.x, e.z, s->seed) + e.offset, r = asset_bounds[e.type][0] * e.size;
        float o[] = {origin.x, origin.y, origin.z}, d[] = {ray.x, ray.y, ray.z},
              lo[] = {e.x - r, base, e.z - r},
              hi[] = {e.x + r, base + asset_bounds[e.type][1] * e.size, e.z + r};
        float near = 0, far = best;
        for (int k = 0; k < 3; k++) {
            if (fabsf(d[k]) < 1e-6) {
                if (o[k] < lo[k] || o[k] > hi[k])
                    far = -1;
                continue;
            }
            float a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k];
            near = fmaxf(near, fminf(a, b));
            far = fminf(far, fmaxf(a, b));
        }
        if (near <= far && near < best) {
            best = near;
            id = i;
        }
    }
    return id;
}
