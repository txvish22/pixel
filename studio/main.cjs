const { app, BrowserWindow, Menu } = require("electron");
const path = require("node:path");
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1536,
    height: 940,
    minWidth: 880,
    minHeight: 600,
    title: "Pixel",
    backgroundColor: "#131518",
    icon: path.join(__dirname, "pixel.ico"),
    webPreferences: {
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.loadFile("index.html");
});
app.on("window-all-closed", () => app.quit());
