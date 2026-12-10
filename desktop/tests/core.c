#include "../player.h"
#include "../world.h"
#include <assert.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

static void serial(void) {
    Scene original, restored;
    demo(&original);
    FILE *f = tmpfile();
    assert(f && save_scene(f, &original));
    rewind(f);
    assert(read_scene(f, &restored));
    fclose(f);
    assert(restored.count == original.count && restored.seed == original.seed);
    for (int i = 0; i < original.count; i++)
        assert(memcmp(&restored.items[i], &original.items[i], sizeof(Entity)) == 0);
    const char *invalid[] = {"PIXEL_SCENE 9\n1 0",
                             "PIXEL_SCENE 1\n1 -1",
                             "PIXEL_SCENE 1\n1 257",
                             "PIXEL_SCENE 1\n1 1\n1 nan 0 0 0 1",
                             "PIXEL_SCENE 1\n1 1\n99 0 0 0 0 1",
                             "PIXEL_SCENE 1\n1 1\n1 0 0"};
    for (unsigned i = 0; i < sizeof invalid / sizeof *invalid; i++) {
        Scene before = restored;
        f = tmpfile();
        assert(f);
        fputs(invalid[i], f);
        rewind(f);
        assert(!read_scene(f, &restored) && !memcmp(&before, &restored, sizeof before));
        fclose(f);
    }
}
static void expedition(void) {
    Scene s;
    demo(&s);
    Scene before = s;
    Player p;
    spawn(&p, &s);
    for (int i = 0; i < 420; i++)
        walk(&p, &s, 0, -.08f, 0, .016f);
    assert(p.count == p.total && p.count == 3);
    assert(!memcmp(&s, &before, sizeof s));
    spawn(&p, &s);
    assert(!p.count);
    float floor = p.position.y;
    walk(&p, &s, 0, 0, 1, .016f);
    assert(p.position.y > floor && !p.grounded);
    for (int i = 0; i < 120; i++)
        walk(&p, &s, 0, 0, 0, .016f);
    assert(p.grounded && fabsf(p.position.y - floor) < .001f);
    s.count = 1;
    s.items[0] = (Entity){COLUMN, 0, 5, 0, 0, 1};
    spawn(&p, &s);
    for (int i = 0; i < 120; i++)
        walk(&p, &s, 0, -.06, 0, .016f);
    assert(p.position.z > 5.8);
}
int main(void) {
    Scene assets = {0};
    Mesh asset_mesh = {0};
    for (int type = FERN; type < TYPE_COUNT; type++) {
        Entity asset = {type, 3, -8, 2, 45, 1.3f};
        assets.items[assets.count++] = asset;
        int before = asset_mesh.n;
        geometry(&asset_mesh, asset, assets.seed);
        assert(asset_mesh.n > before);
    }
    FILE *file = tmpfile();
    assert(file && save_scene(file, &assets));
    rewind(file);
    Scene restored;
    assert(read_scene(file, &restored) && restored.count == assets.count);
    for (int i = 0; i < assets.count; i++)
        assert(memcmp(&restored.items[i], &assets.items[i], sizeof(Entity)) == 0);
    fclose(file);
    free(asset_mesh.data);
    serial();
    expedition();
    Scene s;
    demo(&s);
    Mesh mesh = {0};
    landscape(&mesh, s.seed);
    assert(mesh.n % 3 == 0 && mesh.n > 50000);
    for (int i = 0; i < mesh.n; i++)
        assert(isfinite(mesh.data[i].p.y));
    for (int i = 0; i < s.count; i++) {
        int start = mesh.n;
        geometry(&mesh, s.items[i], s.seed);
        assert(mesh.n > start);
    }
    s.count = 1;
    s.items[0] = (Entity){RELIC, 0, 0, 0, 0, 1};
    assert(pick_entity(&s, v(0, land(0, 0, s.seed) + 1, 4), v(0, 0, -1)) == 0);
    assert(pick_entity(&s, v(6, 10, 4), v(0, 0, -1)) == -1);
    free(mesh.data);
    puts("passed scene, malformed input, geometry, picking, terrain collision, jump, relics and "
         "runtime isolation");
    return 0;
}
