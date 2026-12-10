#define UNICODE
#include "lighting.h"
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include "player.h"
#include "render.h"
#include <commdlg.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <wchar.h>
#include <windows.h>
#include <windowsx.h>

enum { NEW = 100, OPEN, SAVE, EXPORT, RUN, VIEW, ADD, REMOVE, APPLY, DEMO, LIST, KIND };
static HWND mainwin, canvas, list, kind, fields[5], status, play, table[32], labels[5];
static HFONT font, titlefont;
static HBRUSH graphite, fieldbrush;
static HDC dc;
static HGLRC context;
static Scene scene;
static Scene history[24], future[24];
static int pastCount, futureCount;
static void push_snapshot(Scene *stack, int *count, const Scene *value) {
    if (*count == 24) {
        memmove(stack, stack + 1, 23 * sizeof(Scene));
        *count = 23;
    }
    stack[(*count)++] = *value;
}
static void checkpoint(void) {
    push_snapshot(history, &pastCount, &scene);
    futureCount = 0;
}
static Mesh terrain, actors;
static Camera cam, editCam;
static int selected = -1, wire, running, standalone, dirty, dragging, panning, won, orbiting;
static Player player;
static Vec pivot;
static float orbitDistance;
static POINT last;
static int moving, moved, lifting;
static Vec grabPoint;
static Entity grabEntity;
static int plane_point(HWND window, int x, int y, float height, Vec *out) {
    RECT rect;
    GetClientRect(window, &rect);
    if (!rect.bottom)
        return 0;
    Vec ray = screen_ray(cam, x, y, rect.right, rect.bottom);
    if (fabsf(ray.y) < .002f)
        return 0;
    float distance = (height - cam.eye.y) / ray.y;
    if (distance <= 0 || distance > 160)
        return 0;
    *out = plus(cam.eye, times(ray, distance));
    return 1;
}
static LARGE_INTEGER freq, previous;
static float reportTime;
static int frameCount;
static const wchar_t *names[] = {L"Canopy palm", L"Stone arch", L"Broken column", L"Basalt rock",
                                 L"Sun relic", L"Fern", L"Ruined wall", L"Obelisk", L"Wooden crate"};
static const wchar_t *axes[] = {L"Position X", L"Position Z", L"Elevation offset",
                                L"Rotation Y (deg)", L"Uniform scale"};
static void say(const wchar_t *s) { SetWindowTextW(status, s); }
static void reset_cam(void) { cam = (Camera){v(-2.6, 3.1, 12), .16f, -.085f}; }
static void rebuild(int ground) {
    lighting_dirty();
    if (ground) {
        terrain.n = 0;
        landscape(&terrain, scene.seed);
    }
    actors.n = 0;
    for (int i = 0; i < scene.count; i++)
        if (!running || !player.collected[i])
            geometry(&actors, scene.items[i], scene.seed);
}
static void inspect(void) {
    int valid = selected >= 0 && selected < scene.count;
    float vals[5] = {0};
    if (valid) {
        Entity e = scene.items[selected];
        float a[] = {e.x, e.z, e.offset, e.yaw, e.size};
        memcpy(vals, a, sizeof vals);
    }
    for (int i = 0; i < 5; i++) {
        wchar_t buf[40] = L"";
        if (valid)
            swprintf(buf, 40, L"%.3f", (double)vals[i]);
        SetWindowTextW(fields[i], buf);
        EnableWindow(fields[i], valid && !running);
    }
    EnableWindow(table[APPLY - NEW], valid && !running);
    EnableWindow(table[REMOVE - NEW], valid && !running);
    SendMessageW(list, LB_SETCURSEL, selected, 0);
}
static void hierarchy(void) {
    SendMessageW(list, LB_RESETCONTENT, 0, 0);
    for (int i = 0; i < scene.count; i++) {
        wchar_t buf[100];
        swprintf(buf, 100, L"%02d    %ls", i + 1, names[scene.items[i].type]);
        SendMessageW(list, LB_ADDSTRING, 0, (LPARAM)buf);
    }
    inspect();
}
static void run(int on) {
    if (on) {
        editCam = cam;
        spawn(&player, &scene);
        cam = (Camera){player.position, 0, -.05f};
        won = 0;
    } else
        cam = editCam;
    running = on;
    rebuild(0);
    SetWindowTextW(play, on ? L"Stop" : L"Play");
    for (int id = NEW; id <= DEMO; id++)
        if (table[id - NEW] && id != VIEW && id != RUN)
            EnableWindow(table[id - NEW], !on);
    EnableWindow(kind, !on);
    EnableWindow(list, !on);
    inspect();
    SetFocus(canvas);
}
static int discard(void) {
    return !dirty || MessageBoxW(mainwin, L"Discard unsaved scene changes?", L"Pixel",
                                 MB_YESNO | MB_ICONQUESTION) == IDYES;
}
static int choose(wchar_t *path, int opening, int game) {
    OPENFILENAMEW o = {0};
    o.lStructSize = sizeof o;
    o.hwndOwner = mainwin;
    o.lpstrFile = path;
    o.nMaxFile = 32768;
    o.lpstrFilter = game ? L"Windows game\0*.exe\0\0" : L"Pixel scene\0*.pxscene\0\0";
    o.lpstrDefExt = game ? L"exe" : L"pxscene";
    o.Flags = OFN_EXPLORER | OFN_NOCHANGEDIR | OFN_PATHMUSTEXIST |
              (opening ? OFN_FILEMUSTEXIST : OFN_OVERWRITEPROMPT);
    return opening ? GetOpenFileNameW(&o) : GetSaveFileNameW(&o);
}
static const char marker[8] = {'P', 'X', 'G', 'A', 'M', 'E', '0', '1'};
static int embedded(const wchar_t *file, Scene *out) {
    FILE *f = _wfopen(file, L"rb");
    if (!f)
        return 0;
    uint32_t off;
    char tag[8];
    int ok = !fseek(f, -12, SEEK_END) && fread(&off, 4, 1, f) == 1 && fread(tag, 1, 8, f) == 8 &&
             !memcmp(tag, marker, 8) && !fseek(f, off, SEEK_SET) && read_scene(f, out);
    fclose(f);
    return ok;
}
static int write_file(const wchar_t *path, int game) {
    wchar_t tmp[32768], dir[32768];
    if (wcslen(path) >= 32740)
        return 0;
    wcscpy(dir, path);
    wchar_t *slash = wcsrchr(dir, L'\\');
    if (!slash)
        return 0;
    slash[1] = 0;
    if (!GetTempFileNameW(dir, L"pxl", 0, tmp))
        return 0;
    FILE *out = _wfopen(tmp, L"wb");
    int ok = out != NULL;
    if (ok && game) {
        wchar_t self[32768];
        GetModuleFileNameW(NULL, self, 32768);
        FILE *src = _wfopen(self, L"rb");
        ok = src != NULL;
        if (src) {
            char buffer[16384];
            size_t n;
            while (ok && (n = fread(buffer, 1, sizeof buffer, src)) > 0)
                ok = fwrite(buffer, 1, n, out) == n;
            ok = ok && !ferror(src);
            fclose(src);
        }
    }
    if (ok) {
        long start = ftell(out);
        uint32_t offset = (uint32_t)start;
        ok = start >= 0 && save_scene(out, &scene);
        if (ok && game)
            ok = fwrite(&offset, 4, 1, out) == 1 && fwrite(marker, 1, 8, out) == 8;
    }
    if (out && fclose(out) != 0)
        ok = 0;
    if (ok)
        ok = MoveFileExW(tmp, path, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH);
    if (!ok)
        DeleteFileW(tmp);
    return ok;
}
static HWND control(const wchar_t *cls, const wchar_t *text, DWORD style, int id) {
    HWND h = CreateWindowExW(0, cls, text, WS_CHILD | WS_VISIBLE | style, 0, 0, 1, 1, mainwin,
                             (HMENU)(INT_PTR)id, GetModuleHandleW(NULL), NULL);
    SendMessageW(h, WM_SETFONT, (WPARAM)font, TRUE);
    return h;
}
static HWND heading, transform, assetLabel, brand;
static void layout(void) {
    RECT r;
    GetClientRect(mainwin, &r);
    int w = r.right, h = r.bottom, panel = 254, cw = standalone ? w : w - panel;
    MoveWindow(canvas, 0, standalone ? 0 : 48, cw, h - (standalone ? 32 : 80), TRUE);
    MoveWindow(status, 12, h - 26, w - 18, 22, TRUE);
    if (standalone)
        return;
    MoveWindow(brand, 13, 10, 95, 30, TRUE);
    int x = 108;
    int ids[] = {NEW, OPEN, SAVE, EXPORT, DEMO, VIEW, RUN};
    int widths[] = {49, 55, 53, 91, 83, 87, 62};
    for (int i = 0; i < 7; i++) {
        MoveWindow(table[ids[i] - NEW], x, 9, widths[i], 30, TRUE);
        x += widths[i] + 4;
    }
    int px = cw + 12, pw = panel - 24;
    MoveWindow(heading, px, 60, pw, 24, TRUE);
    int listH = h / 3;
    if (listH > 250)
        listH = 250;
    if (listH < 86)
        listH = 86;
    MoveWindow(list, px, 88, pw, listH, TRUE);
    int y = 100 + listH;
    MoveWindow(assetLabel, px, y, pw, 20, TRUE);
    MoveWindow(kind, px, y + 24, pw - 100, 170, TRUE);
    MoveWindow(table[ADD - NEW], px + pw - 94, y + 23, 44, 26, TRUE);
    MoveWindow(table[REMOVE - NEW], px + pw - 47, y + 23, 47, 26, TRUE);
    y += 65;
    MoveWindow(transform, px, y, pw, 25, TRUE);
    y += 32;
    for (int i = 0; i < 5; i++) {
        MoveWindow(labels[i], px, y + 3, 123, 22, TRUE);
        MoveWindow(fields[i], px + 126, y, pw - 126, 24, TRUE);
        y += 29;
    }
    MoveWindow(table[APPLY - NEW], px, y + 5, pw, 28, TRUE);
}
static void command(int id) {
    if (id == LIST) {
        selected = (int)SendMessageW(list, LB_GETCURSEL, 0, 0);
        inspect();
        return;
    }
    if (id == RUN) {
        run(!running);
        return;
    }
    if (id == VIEW) {
        wire = !wire;
        return;
    }
    if (running)
        return;
    wchar_t path[32768] = L"";
    if (id == NEW || id == DEMO) {
        if (!discard())
            return;
        checkpoint();
        demo(&scene);
        if (id == NEW)
            scene.count = 0;
        selected = -1;
        dirty = 1;
        reset_cam();
        rebuild(1);
        hierarchy();
    }
    if (id == OPEN && choose(path, 1, 0) && discard()) {
        FILE *f = _wfopen(path, L"rb");
        Scene next;
        int ok = read_scene(f, &next);
        if (f)
            fclose(f);
        if (!ok) {
            MessageBoxW(mainwin, L"Invalid or unsupported scene.", L"Pixel", MB_ICONERROR);
            return;
        }
        checkpoint();
        scene = next;
        selected = -1;
        dirty = 0;
        reset_cam();
        rebuild(1);
        hierarchy();
    }
    if ((id == SAVE || id == EXPORT) && choose(path, 0, id == EXPORT)) {
        if (!write_file(path, id == EXPORT))
            MessageBoxW(mainwin, L"Could not write the selected file.", L"Pixel", MB_ICONERROR);
        else if (id == SAVE)
            dirty = 0;
    }
    if (id == ADD && scene.count < MAX_ENTITIES) {
        Vec p = plus(cam.eye, times(forward(cam), 7));
        p.x = fmaxf(-35, fminf(35, p.x));
        p.z = fmaxf(-62, fminf(32, p.z));
        checkpoint();
        selected = scene.count++;
        scene.items[selected] =
            (Entity){(int)SendMessageW(kind, CB_GETCURSEL, 0, 0), p.x, p.z, 0, 0, 1};
        dirty = 1;
        rebuild(0);
        hierarchy();
    }
    if (id == REMOVE && selected >= 0) {
        checkpoint();
        memmove(scene.items + selected, scene.items + selected + 1,
                (scene.count - selected - 1) * sizeof(Entity));
        scene.count--;
        selected = -1;
        dirty = 1;
        rebuild(0);
        hierarchy();
    }
    if (id == APPLY && selected >= 0) {
        float vals[5], lo[] = {-36, -64, -40, -360, .1f}, hi[] = {36, 64, 40, 360, 6};
        for (int i = 0; i < 5; i++) {
            wchar_t buf[80], *end;
            GetWindowTextW(fields[i], buf, 80);
            vals[i] = (float)wcstod(buf, &end);
            if (end == buf || *end || !(vals[i] >= lo[i] && vals[i] <= hi[i])) {
                wchar_t msg[128];
                swprintf(msg, 128, L"%ls must be between %.1f and %.1f.", axes[i], (double)lo[i],
                         (double)hi[i]);
                MessageBoxW(mainwin, msg, L"Transform", MB_ICONWARNING);
                return;
            }
        }
        checkpoint();
        scene.items[selected] =
            (Entity){scene.items[selected].type, vals[0], vals[1], vals[2], vals[3], vals[4]};
        dirty = 1;
        rebuild(0);
        inspect();
    }
}
static float key(int k) { return (GetAsyncKeyState(k) & 0x8000) ? 1.f : 0.f; }
static void frame(void) {
    LARGE_INTEGER now;
    QueryPerformanceCounter(&now);
    float elapsed = (float)((double)(now.QuadPart - previous.QuadPart) / freq.QuadPart);
    previous = now;
    float dt = fminf(.06f, elapsed);
    if (GetFocus() == canvas && !moving && !won && !key(VK_CONTROL)) {
        float dx = key('D') - key('A'), dz = key('W') - key('S');
        float speed = (running ? 5.f : 9.f) * dt / fmaxf(1, sqrtf(dx * dx + dz * dz));
        float mx = speed * (cosf(cam.yaw) * dx + sinf(cam.yaw) * dz),
              mz = speed * (sinf(cam.yaw) * dx - cosf(cam.yaw) * dz);
        if (!running) {
            cam.eye.x += mx;
            cam.eye.z += mz;
            cam.eye.y += (key('E') - key('Q')) * dt * 6;
        } else {
            int before = player.count;
            walk(&player, &scene, mx, mz, key(VK_SPACE) != 0, dt);
            cam.eye = player.position;
            if (before != player.count)
                rebuild(0);
            won = player.total > 0 && player.count == player.total;
        }
    }
    RECT r;
    GetClientRect(canvas, &r);
    draw_world(&terrain, &actors, cam, r.right, r.bottom, wire);
    if (!running && selected >= 0) {
        Entity e = scene.items[selected];
        float y = land(e.x, e.z, scene.seed) + e.offset + .06f;
        glDisable(GL_FOG);
        glDisable(GL_DEPTH_TEST);
        glColor3f(.55f, .94f, .72f);
        glBegin(GL_LINE_LOOP);
        float radius = e.size * (e.type == ARCH ? 2.8f : .9f);
        for (int k = 0; k < 48; k++) {
            float a = k * 6.283185f / 48;
            glVertex3f(e.x + radius * cosf(a), y, e.z + radius * sinf(a));
        }
        glEnd();
        glEnable(GL_DEPTH_TEST);
    }
    SwapBuffers(dc);
    reportTime += elapsed;
    frameCount++;
    if (reportTime > .35f) {
        wchar_t buf[256];
        if (running)
            swprintf(
                buf, 256,
                L"%ls   %d / %d relics     |     WASD move    RMB look    Space jump    R restart",
                won ? L"Expedition complete" : L"Expedition", player.count, player.total);
        else
            swprintf(buf, 256,
                     L"%ls  |  %d objects   %d triangles   %.1f ms/frame   |   RMB look   MMB pan  "
                     L" Wheel dolly   WASD fly   Q/E height",
                     dirty ? L"Modified" : L"Scene", scene.count, (terrain.n + actors.n) / 3,
                     1000.0 * reportTime / frameCount);
        say(buf);
        reportTime = 0;
        frameCount = 0;
    }
}
static LRESULT CALLBACK viewport(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == WM_LBUTTONDOWN) {
        SetFocus(h);
        if (!running) {
            RECT r;
            GetClientRect(h, &r);
            selected =
                pick_entity(&scene, cam.eye,
                            screen_ray(cam, GET_X_LPARAM(lp), GET_Y_LPARAM(lp), r.right, r.bottom));
            inspect();
            if (selected >= 0 && !dragging) {
                grabEntity = scene.items[selected];
                last = (POINT){GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
                lifting = (wp & MK_SHIFT) != 0;
                float height = land(grabEntity.x, grabEntity.z, scene.seed) + grabEntity.offset;
                moving = lifting || plane_point(h, last.x, last.y, height, &grabPoint);
                moved = 0;
                if (moving)
                    SetCapture(h);
            }
        }
        return 0;
    }
    if (msg == WM_LBUTTONUP && moving) {
        ReleaseCapture();
        return 0;
    }
    if (msg == WM_MOUSEMOVE && moving) {
        int x = GET_X_LPARAM(lp), y = GET_Y_LPARAM(lp);
        if (!moved && abs(x - last.x) + abs(y - last.y) < 4)
            return 0;
        Entity next = grabEntity;
        if (lifting) {
            next.offset = fmaxf(-40, fminf(40, next.offset + (last.y - y) * .045f));
        } else {
            Vec point;
            if (!plane_point(h, x, y, grabPoint.y, &point))
                return 0;
            next.x = fmaxf(-36, fminf(36, next.x + point.x - grabPoint.x));
            next.z = fmaxf(-64, fminf(64, next.z + point.z - grabPoint.z));
        }
        if (!moved)
            checkpoint();
        moved = dirty = 1;
        scene.items[selected] = next;
        rebuild(0);
        inspect();
        return 0;
    }
    if (moving && (msg == WM_RBUTTONDOWN || msg == WM_MBUTTONDOWN))
        return 0;
    if (msg == WM_RBUTTONDOWN || msg == WM_MBUTTONDOWN) {
        SetFocus(h);
        SetCapture(h);
        dragging = 1;
        panning = msg == WM_MBUTTONDOWN;
        orbiting = !running && !panning && key(VK_MENU) && selected >= 0;
        if (orbiting) {
            Entity e = scene.items[selected];
            pivot = v(e.x, land(e.x, e.z, scene.seed) + e.offset + e.size, e.z);
            Vec delta = minus(pivot, cam.eye);
            orbitDistance = fmaxf(.1f, sqrtf(dot3(delta, delta)));
            cam.pitch = asinf(delta.y / orbitDistance);
            cam.yaw = atan2f(delta.x, -delta.z);
        }
        last = (POINT){GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        return 0;
    }
    if (msg == WM_CAPTURECHANGED) {
        moving = 0;
        dragging = 0;
        return 0;
    }
    if (msg == WM_MOUSEMOVE && dragging) {
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        float dx = p.x - last.x, dy = p.y - last.y;
        last = p;
        if (panning && !running) {
            Vec right = unit(cross3(forward(cam), v(0, 1, 0)));
            cam.eye = plus(cam.eye, plus(times(right, -dx * .025f), v(0, dy * .025f, 0)));
        } else {
            cam.yaw += dx * .006f;
            cam.pitch = fminf(1.48f, fmaxf(-1.48f, cam.pitch - dy * .006f));
            if (orbiting)
                cam.eye = minus(pivot, times(forward(cam), orbitDistance));
        }
        return 0;
    }
    if (msg == WM_RBUTTONUP || msg == WM_MBUTTONUP) {
        ReleaseCapture();
        return 0;
    }
    if (msg == WM_MOUSEWHEEL && !running) {
        cam.eye = plus(cam.eye, times(forward(cam), GET_WHEEL_DELTA_WPARAM(wp) / 120.f));
        return 0;
    }
    if (msg == WM_KEYDOWN && !moving && !running && key(VK_CONTROL)) {
        if (wp == 'S') {
            command(SAVE);
            return 0;
        }
        if (wp == 'D' && selected >= 0 && scene.count < MAX_ENTITIES) {
            checkpoint();
            Entity copy = scene.items[selected];
            copy.x = fminf(36, copy.x + 1);
            selected = scene.count++;
            scene.items[selected] = copy;
            dirty = 1;
            rebuild(0);
            hierarchy();
            return 0;
        }
        if ((wp == 'Z' && pastCount) || (wp == 'Y' && futureCount)) {
            if (wp == 'Z') {
                push_snapshot(future, &futureCount, &scene);
                scene = history[--pastCount];
            } else {
                push_snapshot(history, &pastCount, &scene);
                scene = future[--futureCount];
            }
            selected = -1;
            dirty = 1;
            rebuild(1);
            hierarchy();
            return 0;
        }
    }
    if (msg == WM_KEYDOWN && running && wp == 'R') {
        Camera backup = editCam;
        run(1);
        editCam = backup;
        return 0;
    }
    if (msg == WM_KEYDOWN && wp == VK_ESCAPE && running) {
        if (standalone)
            PostMessageW(mainwin, WM_CLOSE, 0, 0);
        else
            run(0);
        return 0;
    }
    if (msg == WM_ERASEBKGND)
        return 1;
    return DefWindowProcW(h, msg, wp, lp);
}
static LRESULT CALLBACK window(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_GETMINMAXINFO:
        ((MINMAXINFO *)lp)->ptMinTrackSize = (POINT){880, 690};
        return 0;
    case WM_SIZE:
        if (canvas)
            layout();
        return 0;
    case WM_COMMAND:
        if (LOWORD(wp) == LIST && HIWORD(wp) != LBN_SELCHANGE)
            return 0;
        command(LOWORD(wp));
        return 0;
    case WM_TIMER:
        if (!IsIconic(h))
            frame();
        return 0;
    case WM_CTLCOLORSTATIC:
    case WM_CTLCOLOREDIT:
    case WM_CTLCOLORLISTBOX: {
        int input = msg != WM_CTLCOLORSTATIC;
        SetTextColor((HDC)wp, RGB(221, 229, 225));
        SetBkColor((HDC)wp, input ? RGB(39, 45, 44) : RGB(25, 30, 30));
        return (LRESULT)(input ? fieldbrush : graphite);
    }
    case WM_DRAWITEM: {
        DRAWITEMSTRUCT *d = (DRAWITEMSTRUCT *)lp;
        if (d->CtlType != ODT_BUTTON)
            break;
        COLORREF bg = d->CtlID == RUN ? RGB(57, 102, 83) : RGB(47, 56, 54);
        if (d->itemState & ODS_SELECTED)
            bg = RGB(66, 81, 75);
        SetDCBrushColor(d->hDC, bg);
        FillRect(d->hDC, &d->rcItem, (HBRUSH)GetStockObject(DC_BRUSH));
        wchar_t text[80];
        GetWindowTextW(d->hwndItem, text, 80);
        SetBkMode(d->hDC, TRANSPARENT);
        SetTextColor(d->hDC, d->itemState & ODS_DISABLED ? RGB(139, 145, 139) : RGB(237, 242, 237));
        DrawTextW(d->hDC, text, -1, &d->rcItem, DT_SINGLELINE | DT_VCENTER | DT_CENTER);
        if (d->itemState & ODS_FOCUS)
            DrawFocusRect(d->hDC, &d->rcItem);
        return TRUE;
    }
    case WM_CLOSE:
        if (standalone || discard())
            DestroyWindow(h);
        return 0;
    case WM_DESTROY:
        KillTimer(h, 1);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}
int WINAPI wWinMain(HINSTANCE inst, HINSTANCE prev, LPWSTR args, int show) {
    (void)prev;
    (void)args;
    SetProcessDPIAware();
    graphite = CreateSolidBrush(RGB(25, 30, 30));
    fieldbrush = CreateSolidBrush(RGB(39, 45, 44));
    WNDCLASSW wc = {0};
    wc.style = CS_OWNDC;
    wc.hInstance = inst;
    wc.hCursor = LoadCursorW(0, IDC_ARROW);
    wc.lpfnWndProc = viewport;
    wc.lpszClassName = L"PixelSceneView";
    RegisterClassW(&wc);
    wc.style = 0;
    wc.lpfnWndProc = window;
    wc.hbrBackground = graphite;
    wc.lpszClassName = L"PixelWorkbench";
    RegisterClassW(&wc);
    wchar_t self[32768];
    GetModuleFileNameW(NULL, self, 32768);
    demo(&scene);
    standalone = embedded(self, &scene);
    mainwin = CreateWindowW(wc.lpszClassName,
                            standalone ? L"Pixel | Expedition" : L"Pixel | World Editor",
                            WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN, CW_USEDEFAULT, CW_USEDEFAULT,
                            1320, 840, 0, 0, inst, 0);
    if (!mainwin)
        return 1;
    font = CreateFontW(-15, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY,
                       0, L"Segoe UI");
    titlefont = CreateFontW(-21, 0, 0, 0, FW_SEMIBOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0,
                            CLEARTYPE_QUALITY, 0, L"Segoe UI");
    canvas = control(L"PixelSceneView", L"", 0, 0);
    dc = GetDC(canvas);
    PIXELFORMATDESCRIPTOR fmt = {0};
    fmt.nSize = sizeof fmt;
    fmt.nVersion = 1;
    fmt.dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER;
    fmt.iPixelType = PFD_TYPE_RGBA;
    fmt.cColorBits = 32;
    fmt.cDepthBits = 24;
    int pf = ChoosePixelFormat(dc, &fmt);
    if (!pf || !SetPixelFormat(dc, pf, &fmt) || !(context = wglCreateContext(dc)) ||
        !wglMakeCurrent(dc, context)) {
        MessageBoxW(mainwin, L"Could not initialize OpenGL. Check your graphics driver.", L"Pixel",
                    MB_ICONERROR);
        return 2;
    }
    status = control(L"STATIC", L"Opening scene", 0, 0);
    if (!standalone) {
        brand = control(L"STATIC", L"PIXEL", 0, 0);
        SendMessageW(brand, WM_SETFONT, (WPARAM)titlefont, 0);
        const wchar_t *buttons[] = {L"New",       L"Open", L"Save", L"Export game",     L"Play",
                                    L"Wireframe", L"Add",  L"Del",  L"Apply transform", L"Example"};
        for (int i = NEW; i <= DEMO; i++)
            table[i - NEW] = control(L"BUTTON", buttons[i - NEW], BS_OWNERDRAW | WS_TABSTOP, i);
        play = table[RUN - NEW];
        heading = control(L"STATIC", L"Scene hierarchy", 0, 0);
        assetLabel = control(L"STATIC", L"Asset palette", 0, 0);
        transform = control(L"STATIC", L"Transform", 0, 0);
        list = control(L"LISTBOX", L"", LBS_NOTIFY | WS_VSCROLL | WS_TABSTOP, LIST);
        kind = control(L"COMBOBOX", L"", CBS_DROPDOWNLIST | WS_TABSTOP, KIND);
        for (int i = 0; i < TYPE_COUNT; i++)
            SendMessageW(kind, CB_ADDSTRING, 0, (LPARAM)names[i]);
        SendMessageW(kind, CB_SETCURSEL, 0, 0);
        for (int i = 0; i < 5; i++) {
            labels[i] = control(L"STATIC", axes[i], 0, 0);
            fields[i] = control(L"EDIT", L"", ES_AUTOHSCROLL | WS_TABSTOP, 0);
        }
        selected = scene.count ? 0 : -1;
        hierarchy();
    }
    reset_cam();
    rebuild(1);
    if (standalone)
        run(1);
    layout();
    ShowWindow(mainwin, show);
    UpdateWindow(mainwin);
    SetFocus(canvas);
    QueryPerformanceFrequency(&freq);
    QueryPerformanceCounter(&previous);
    SetTimer(mainwin, 1, 16, NULL);
    if (!wcscmp(args, L"--verify")) {
        command(NEW);
        command(ADD);
        if (scene.count != 1)
            return 10;
        SetWindowTextW(fields[0], L"3.25");
        command(APPLY);
        if (scene.items[0].x != 3.25f)
            return 11;
        run(1);
        frame();
        run(0);
        if (scene.items[0].x != 3.25f || running)
            return 12;
        wchar_t temp[32768], file[32768];
        GetTempPathW(32768, temp);
        if (!GetTempFileNameW(temp, L"pxv", 0, file))
            return 13;
        Scene restored;
        int ok = write_file(file, 0);
        FILE *f = _wfopen(file, L"rb");
        ok = ok && read_scene(f, &restored);
        if (f)
            fclose(f);
        ok = ok && write_file(file, 1) && embedded(file, &restored) && restored.count == 1 &&
             restored.items[0].x == 3.25f;
        DeleteFileW(file);
        dirty = 0;
        DestroyWindow(mainwin);
        return ok ? 0 : 14;
    }
    MSG msg;
    while (GetMessageW(&msg, 0, 0, 0) > 0) {
        if (GetFocus() == canvas || !IsDialogMessageW(mainwin, &msg)) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    wglMakeCurrent(NULL, NULL);
    wglDeleteContext(context);
    free(terrain.data);
    free(actors.data);
    DeleteObject(font);
    DeleteObject(titlefont);
    DeleteObject(graphite);
    DeleteObject(fieldbrush);
    return 0;
}
