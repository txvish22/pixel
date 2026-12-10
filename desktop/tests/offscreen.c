#include "../render.h"
#include <assert.h>
#include <stdlib.h>
#include <time.h>
extern void *eglGetPlatformDisplay(unsigned, void *, const int *),
    *eglCreatePbufferSurface(void *, void *, const int *),
    *eglCreateContext(void *, void *, void *, const int *);
extern unsigned eglInitialize(void *, int *, int *), eglBindAPI(unsigned),
    eglChooseConfig(void *, const int *, void **, int, int *),
    eglMakeCurrent(void *, void *, void *, void *);
int main(int argc, char **argv) {
    int w = 1280, h = 720, maj, min, n;
    void *d = eglGetPlatformDisplay(0x31DD, NULL, NULL), *config;
    assert(eglInitialize(d, &maj, &min));
    assert(eglBindAPI(0x30A2));
    int attrs[] = {0x3033, 1, 0x3040, 8, 0x3025, 24, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3038};
    assert(eglChooseConfig(d, attrs, &config, 1, &n) && n);
    int size[] = {0x3057, w, 0x3056, h, 0x3038};
    void *s = eglCreatePbufferSurface(d, config, size),
         *c = eglCreateContext(d, config, NULL, NULL);
    assert(eglMakeCurrent(d, s, s, c));
    Scene scene;
    demo(&scene);
    Mesh t = {0}, a = {0};
    landscape(&t, scene.seed);
    for (int i = 0; i < scene.count; i++)
        geometry(&a, scene.items[i], scene.seed);
    Camera cam = {v(-2.6, 3.1, 12), .16, -.085};
    draw_world(&t, &a, cam, w, h, 0);
    glFinish();
    struct timespec start, end;
    timespec_get(&start, TIME_UTC);
    for (int i = 0; i < 60; i++) {
        draw_world(&t, &a, cam, w, h, 0);
        glFinish();
    }
    timespec_get(&end, TIME_UTC);
    printf("%s; %d triangles; %.2f ms/frame at %dx%d, 60 frames\n", glGetString(GL_RENDERER),
           (t.n + a.n) / 3,
           ((end.tv_sec - start.tv_sec) * 1000. + (end.tv_nsec - start.tv_nsec) / 1e6) / 60, w, h);
    unsigned char *p = calloc(w * h, 3);
    glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, p);
    assert(!glGetError());
    FILE *f = fopen(argc > 1 ? argv[1] : "pixel-viewport.ppm", "wb");
    assert(f);
    fprintf(f, "P6\n%d %d\n255\n", w, h);
    for (int i = h - 1; i >= 0; i--)
        fwrite(p + 3 * w * i, 3, w, f);
    fclose(f);
}
