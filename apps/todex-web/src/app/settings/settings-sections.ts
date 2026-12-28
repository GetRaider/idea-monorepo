/** The section an address opens; older links used a hash, and Google returns with its result. */
export function settingsSection(
  search: { get: (name: string) => string | null },
  hash: string,
): SettingsSectionId {
  const wanted = search.get("section");
  const section = SETTINGS_SECTIONS.find(({ id }) => id === wanted);
  if (section) return section.id;
  if (search.get("google") || hash === "#calendar") return "calendar";
  return "account";
}

export function settingsHref(section: SettingsSectionId): string {
  return `/settings?section=${section}`;
}

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "workspace", label: "Workspace" },
  { id: "preferences", label: "Preferences" },
  { id: "spaces", label: "Spaces & folders" },
  { id: "calendar", label: "Calendar" },
  { id: "execution", label: "Execution" },
  { id: "counters", label: "Counters" },
  { id: "ai", label: "Todex AI & MCP" },
  { id: "integrations", label: "Integrations" },
  { id: "shortcuts", label: "Keyboard shortcuts" },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
