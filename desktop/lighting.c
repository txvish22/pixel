#include "lighting.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#define resolve(name) wglGetProcAddress(name)
#else
extern void *glXGetProcAddress(const unsigned char *);
#define resolve(name) glXGetProcAddress((const unsigned char *)name)
#endif
#ifndef APIENTRY
#define APIENTRY
#endif
#define FUNCTION(type, name, args) static type(APIENTRY *name) args
FUNCTION(GLuint, CreateShader, (GLenum));
FUNCTION(void, ShaderSource, (GLuint, int, const char **, const int *));
FUNCTION(void, CompileShader, (GLuint));
FUNCTION(void, GetShaderiv, (GLuint, GLenum, int *));
FUNCTION(GLuint, CreateProgram, (void));
FUNCTION(void, AttachShader, (GLuint, GLuint));
FUNCTION(void, LinkProgram, (GLuint));
FUNCTION(void, GetProgramiv, (GLuint, GLenum, int *));
FUNCTION(void, UseProgram, (GLuint));
FUNCTION(int, GetUniformLocation, (GLuint, const char *));
FUNCTION(void, Uniform3f, (int, float, float, float));
FUNCTION(void, DeleteShader, (GLuint));
static GLuint program, shadowTexture;
static int initialized, dirty = 1, eyeLocation;
#define MAP 1024
static float depth[MAP * MAP];
static const Vec basisX = {.8f, 0, .6f}, basisY = {.48f, .60f, -.64f}, sun = {-.36f, .8f, .48f};
static const char *vertex =
    "#version 120\n"
    "varying vec3 world, tint; void "
    "main(){world=gl_Vertex.xyz;tint=gl_Color.rgb;gl_Position=ftransform();}";
static const char *fragment =
    "#version 120\n"
    "varying vec3 world,tint;uniform vec3 eye;uniform sampler2D lightMap;"
    "float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}"
    "float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return "
    "mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),"
    "f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3("
    "1,1,1)),f.x),f.y),f.z);}"
    "float grain(vec3 p){return noise(p)*.53+noise(p*2.13)*.27+noise(p*4.31)*.13+noise(p*8.7)*.07;}"
    "float visibility(vec3 p){vec2 uv=vec2(dot(p,vec3(.8,0,.6)),dot(p,vec3(.48,.60,-.64)))/144.+.5;"
    "float d=dot(p,vec3(-.36,.8,.48))/144.+.5;float lit=0.;for(int j=-1;j<=1;j++)for(int "
    "i=-1;i<=1;i++){vec4 tex=texture2D(lightMap,uv+vec2(i,j)/1024.);float "
    "h=dot(tex.rg,vec2(65280.,255.))/65535.;lit+=step(h,d+.0011);}return lit/9.;}"
    "void main(){vec3 p=world;vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(dot(n,eye-p)<0.)n=-n;"
    "float g=grain(p*2.9),fine=noise(p*39.),broad=grain(p*.42);float l=visibility(p);"
    "vec3 col=tint*(.62+.68*g+.20*fine);float green=step(tint.r*1.10,tint.g);"
    "float "
    "moss=smoothstep(.47,.68,broad+.08*n.y)*smoothstep(.38,.68,g)*(.3+.7*max(n.y,0.))*(1.-green);"
    "col=mix(col,vec3(.19,.265,.10)*(.72+g),moss*.75);"
    "float rock=step(.30,abs(n.x)+abs(n.z))*(1.-green);float vein=sin(3.*p.y+11.*grain(p*.75));"
    "col*=1.-rock*.22*smoothstep(.62,.96,vein);vec3 L=vec3(-.36,.8,.48);"
    "col*=vec3(.53,.62,.62)+l*(.23+.75*max(dot(n,L),0.))*vec3(1.15,1.04,.80);"
    "if(tint.b>tint.r*1.4 && tint.g>tint.r*1.55 && abs(p.y+.71)<.015){float "
    "f=pow(1.-clamp(normalize(eye-p).y,0.,1.),3.);float "
    "wave=sin(p.z*14.+4.*noise(p*1.9));col=mix(vec3(.065,.225,.19),vec3(.57,.70,.64),.16+f*.65)+."
    "10*smoothstep(.81,1.,wave)*l;}"
    "if(tint.r>tint.b*3.&&tint.r>tint.g*1.12)col+=.30*tint;"
    "float dist=length(eye-p);float "
    "haze=1.-exp(-.00031*dist*dist);col=mix(col,vec3(.78,.80,.71),haze);"
    "gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.92)),1.);}";
static GLuint compile(GLenum type, const char *s) {
    GLuint sh = CreateShader(type);
    ShaderSource(sh, 1, &s, NULL);
    CompileShader(sh);
    int ok = 0;
    GetShaderiv(sh, 0x8B81, &ok);
    if (!ok) {
        DeleteShader(sh);
        return 0;
    }
    return sh;
}
#define LOAD(name)                                                                                 \
    do {                                                                                           \
        name = (void *)resolve("gl" #name);                                                        \
        if ((uintptr_t)name <= 3 || (intptr_t)name == -1)                                          \
            return;                                                                                \
    } while (0)
static void initialize(void) {
    initialized = 1;
    LOAD(CreateShader);
    LOAD(ShaderSource);
    LOAD(CompileShader);
    LOAD(GetShaderiv);
    LOAD(CreateProgram);
    LOAD(AttachShader);
    LOAD(LinkProgram);
    LOAD(GetProgramiv);
    LOAD(UseProgram);
    LOAD(GetUniformLocation);
    LOAD(Uniform3f);
    LOAD(DeleteShader);
    GLuint vs = compile(0x8B31, vertex), fs = compile(0x8B30, fragment);
    if (!vs || !fs)
        return;
    GLuint p = CreateProgram();
    AttachShader(p, vs);
    AttachShader(p, fs);
    LinkProgram(p);
    DeleteShader(vs);
    DeleteShader(fs);
    int ok = 0;
    GetProgramiv(p, 0x8B82, &ok);
    if (!ok)
        return;
    program = p;
    eyeLocation = GetUniformLocation(p, "eye");
    glGenTextures(1, &shadowTexture);
}
static Vec project(Vec p) {
    return v((dot3(p, basisX) / 144 + .5f) * MAP, (dot3(p, basisY) / 144 + .5f) * MAP,
             dot3(p, sun) / 144 + .5f);
}
static float edge(Vec a, Vec b, float x, float y) {
    return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
}
static void raster(const Mesh *m) {
    for (int i = 0; i < m->n; i += 3) {
        Vec a = project(m->data[i].p), b = project(m->data[i + 1].p), c = project(m->data[i + 2].p);
        float area = edge(a, b, c.x, c.y);
        if (fabsf(area) < .0001f)
            continue;
        int x0 = fmaxf(0, floorf(fminf(a.x, fminf(b.x, c.x)))),
            x1 = fminf(MAP - 1, fmaxf(a.x, fmaxf(b.x, c.x)));
        int y0 = fmaxf(0, floorf(fminf(a.y, fminf(b.y, c.y)))),
            y1 = fminf(MAP - 1, fmaxf(a.y, fmaxf(b.y, c.y)));
        for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++) {
                float u = edge(b, c, x + .5f, y + .5f) / area,
                      w = edge(c, a, x + .5f, y + .5f) / area, k = 1 - u - w;
                if (u < 0 || w < 0 || k < 0)
                    continue;
                float z = u * a.z + w * b.z + k * c.z;
                float *at = &depth[y * MAP + x];
                if (z > *at)
                    *at = z;
            }
    }
}
void lighting_dirty(void) { dirty = 1; }
void lighting_prepare(const Mesh *ground, const Mesh *actors) {
    if (!initialized)
        initialize();
    if (!program || !dirty)
        return;
    dirty = 0;
    memset(depth, 0, sizeof depth);
    raster(ground);
    raster(actors);
    static unsigned char data[MAP * MAP * 4];
    for (int i = 0; i < MAP * MAP; i++) {
        unsigned d = (unsigned)(fminf(1, fmaxf(0, depth[i])) * 65535);
        data[4 * i] = d >> 8;
        data[4 * i + 1] = d & 255;
        data[4 * i + 3] = 255;
    }
    glBindTexture(GL_TEXTURE_2D, shadowTexture);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, MAP, MAP, 0, GL_RGBA, GL_UNSIGNED_BYTE, data);
}
void lighting_begin(Camera c) {
    if (program) {
        UseProgram(program);
        glBindTexture(GL_TEXTURE_2D, shadowTexture);
        Uniform3f(eyeLocation, c.eye.x, c.eye.y, c.eye.z);
    }
}
void lighting_end(void) {
    if (program)
        UseProgram(0);
}
