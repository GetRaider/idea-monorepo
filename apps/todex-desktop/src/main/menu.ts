import { Menu, type MenuItemConstructorOptions } from "electron";

export function installApplicationMenu(
  isDev: boolean,
  openPage: (path: string) => void,
): void {
  const viewSubmenu: MenuItemConstructorOptions[] = [
    { role: "reload" },
    { role: "forceReload" },
    ...(isDev ? [{ role: "toggleDevTools" as const }] : []),
    { type: "separator" },
    { role: "resetZoom" },
    { role: "zoomIn" },
    { role: "zoomOut" },
    { type: "separator" },
    { role: "togglefullscreen" },
  ];
  const goSubmenu: MenuItemConstructorOptions[] = [
    ...PAGES.map(({ label, path }, index) => ({
      label,
      accelerator: `CmdOrCtrl+${index + 1}`,
      click: () => openPage(path),
    })),
    { type: "separator" },
    {
      label: "Settings",
      accelerator: "CmdOrCtrl+,",
      click: () => openPage("/settings"),
    },
  ];
  const template: MenuItemConstructorOptions[] = [];
  if (process.platform === "darwin") template.push({ role: "appMenu" });
  else template.push({ label: "File", submenu: [{ role: "quit" }] });
  template.push(
    { role: "editMenu" },
    { label: "View", submenu: viewSubmenu },
    { label: "Go", submenu: goSubmenu },
    { role: "windowMenu" },
  );
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** The todex-web sidebar pages, in its order, then Inbox. */
const PAGES = [
  { label: "Overview", path: "/overview" },
  { label: "Execution", path: "/execution" },
  { label: "Knowledge", path: "/knowledge" },
  { label: "Calendar", path: "/calendar" },
  { label: "Goals", path: "/goals" },
  { label: "Counters", path: "/counters" },
  { label: "Inbox", path: "/inbox" },
];
