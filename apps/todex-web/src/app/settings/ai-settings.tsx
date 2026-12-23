import { McpAccessGroup } from "./mcp-access";
import { PreferenceSwitch } from "./preference-switch";
import { SettingsGroup } from "./settings.ui";

export function AiSettings() {
  return (
    <>
      <SettingsGroup title="Todex AI">
        <PreferenceSwitch
          preference="aiEnabled"
          label="Enable Todex AI"
          description="The agent inside Todex stays hidden until you turn it on. MCP access works either way."
        />
      </SettingsGroup>
      <McpAccessGroup />
    </>
  );
}
