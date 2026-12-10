#include "render.h"
#include "lighting.h"
#include <math.h>
#include <stddef.h>
Vec forward(Camera c) {
    return v(sinf(c.yaw) * cosf(c.pitch), sinf(c.pitch), -cosf(c.yaw) * cosf(c.pitch));
}
Vec screen_ray(Camera cam, int x, int y, int w, int h) {
    Vec f = forward(cam), r = unit(cross3(f, v(0, 1, 0))), u = cross3(r, f);
    return unit(
        plus(f, plus(times(r, (2.f * x - w) * .57f / h), times(u, (h - 2.f * y) * .57f / h))));
}
static void draw_mesh(const Mesh *m) {
    if (!m->n)
        return;
    glVertexPointer(3, GL_FLOAT, sizeof(Vertex), &m->data[0].p);
    glColorPointer(3, GL_FLOAT, sizeof(Vertex), &m->data[0].c);
    glDrawArrays(GL_TRIANGLES, 0, m->n);
}
static float sky_noise(int x, int y) {
    unsigned n = (unsigned)x * 198491317u + (unsigned)y * 6542989u;
    n ^= n >> 13;
    n *= 1274126177u;
    return (n & 65535u) / 65535.f;
}
static float cloud(float x, float y) {
    int i = (int)floorf(x), j = (int)floorf(y);
    float u = x - i, t = y - j;
    u = u * u * (3 - 2 * u);
    t = t * t * (3 - 2 * t);
    return (1 - t) * ((1 - u) * sky_noise(i, j) + u * sky_noise(i + 1, j)) +
           t * ((1 - u) * sky_noise(i, j + 1) + u * sky_noise(i + 1, j + 1));
}
static void sky(Camera cam, int w, int h) {
    static GLuint texture;
    if (!texture) {
        unsigned char pixels[128 * 128 * 3];
        for (int y = 0; y < 128; y++)
            for (int x = 0; x < 128; x++) {
                float u = x / 128.f, t = y / 128.f;
                float n = cloud(u * 9, t * 9) * .53f + cloud(u * 21, t * 21) * .27f +
                          cloud(u * 45, t * 45) * .14f + cloud(u * 90, t * 90) * .06f;
                float f = fminf(1, fmaxf(0, (n - .42f) * 4));
                Vec c = plus(times(v(.49, .69, .81), 1 - f), times(v(.94, .94, .87), f));
                int k = (y * 128 + x) * 3;
                pixels[k] = (unsigned char)(255 * c.x);
                pixels[k + 1] = (unsigned char)(255 * c.y);
                pixels[k + 2] = (unsigned char)(255 * c.z);
            }
        glGenTextures(1, &texture);
        glBindTexture(GL_TEXTURE_2D, texture);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, 128, 128, 0, GL_RGB, GL_UNSIGNED_BYTE, pixels);
    }
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, texture);
    glColor3f(1, 1, 1);
    for (int row = 0; row < 12; row++) {
        glBegin(GL_TRIANGLE_STRIP);
        for (int col = 0; col <= 24; col++)
            for (int half = 0; half < 2; half++) {
                float x = col / 12.f - 1, y = (row + half) / 6.f - 1;
                Vec ray = screen_ray(cam, (int)((x + 1) * .5f * w), (int)((1 - y) * .5f * h), w, h);
                glTexCoord2f(.5f + ray.x * .43f, .5f + ray.z * .25f + ray.y * .6f);
                glVertex2f(x, y);
            }
        glEnd();
    }
    glDisable(GL_TEXTURE_2D);
}
void draw_world(Mesh *terrain, Mesh *actors, Camera cam, int width, int height, int wire) {
    if (width < 1 || height < 1)
        return;
    glViewport(0, 0, width, height);
    glClearColor(.70f, .78f, .77f, 1);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    glDisable(GL_DEPTH_TEST);
    glDisable(GL_FOG);
    sky(cam, width, height);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    double extent = .057 * (double)width / height;
    glFrustum(-extent, extent, -.057, .057, .1, 180);
    Vec f = forward(cam), r = unit(cross3(f, v(0, 1, 0))), u = cross3(r, f);
    float view[] = {r.x,
                    u.x,
                    -f.x,
                    0,
                    r.y,
                    u.y,
                    -f.y,
                    0,
                    r.z,
                    u.z,
                    -f.z,
                    0,
                    -dot3(r, cam.eye),
                    -dot3(u, cam.eye),
                    dot3(f, cam.eye),
                    1};
    glMatrixMode(GL_MODELVIEW);
    glLoadMatrixf(view);
    glEnable(GL_DEPTH_TEST);
    float fog[] = {.71, .76, .69, 1};
    glEnable(GL_FOG);
    glFogi(GL_FOG_MODE, GL_EXP2);
    glFogf(GL_FOG_DENSITY, .018f);
    glFogfv(GL_FOG_COLOR, fog);
    glPolygonMode(GL_FRONT_AND_BACK, wire ? GL_LINE : GL_FILL);
    glEnableClientState(GL_VERTEX_ARRAY);
    glEnableClientState(GL_COLOR_ARRAY);
    lighting_prepare(terrain, actors);
    lighting_begin(cam);
    draw_mesh(terrain);
    draw_mesh(actors);
    lighting_end();
    glDisableClientState(GL_COLOR_ARRAY);
    glDisableClientState(GL_VERTEX_ARRAY);
    glPolygonMode(GL_FRONT_AND_BACK, GL_FILL);
}
