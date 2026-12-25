/* A window covering the screen that prints every button press it receives. Test fixture. */
#include <X11/Xlib.h>
#include <stdio.h>

int main(void) {
  Display *dpy = XOpenDisplay(NULL);
  if (!dpy) return 1;
  Window win = XCreateSimpleWindow(dpy, DefaultRootWindow(dpy), 0, 0, 1280, 800, 0, 0, 0);
  XSelectInput(dpy, win, ButtonPressMask | StructureNotifyMask);
  XMapWindow(dpy, win);
  for (;;) {
    XEvent ev;
    XNextEvent(dpy, &ev);
    if (ev.type == MapNotify) printf("READY\n");
    if (ev.type == ButtonPress) printf("CLICK %u\n", ev.xbutton.button);
    fflush(stdout);
  }
}
