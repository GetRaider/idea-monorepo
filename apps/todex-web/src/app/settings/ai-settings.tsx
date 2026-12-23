import { McpAccessGroup } from "./mcp-access";
import {
  PreferenceSegments,
  PreferenceSelect,
  PreferenceSwitch,
} from "./preference-controls";
import { SettingsGroup, SettingsRow } from "./settings.ui";

export function AiSettings() {
  return (
    <>
      <SettingsGroup title="Todex AI">
        <PreferenceSwitch
          preference="aiEnabled"
          label="Enable Todex AI"
          description="The agent inside Todex stays hidden until you turn it on. MCP access works either way."
        />
        <PreferenceSegments
          preference="agentMode"
          label="Default chat mode"
          description="Ask answers only. Agent can create and edit."
          options={[
            { value: "ask", label: "Ask" },
            { value: "execute", label: "Agent" },
          ]}
        />
        <PreferenceSwitch
          preference="agentAsksFirst"
          label="Ask before every change"
          description="Agent shows each change and waits for your approval."
        />
        <PreferenceSwitch
          preference="agentWebSearch"
          label="Web search by default"
          description="Adds web sources for wider research."
        />
      </SettingsGroup>
      <McpAccessGroup />
      <SettingsGroup title="Agent permissions">
        <PreferenceSelect
          preference="agentTaskTarget"
          label="Tasks created by agents go to"
          options={[
            { value: "named", label: "The Space in the request" },
            { value: "inbox", label: "Inbox" },
          ]}
        />
        <SettingsRow
          label="Agents can"
          description="Read and write tasks and docs, and read Spaces. The agent in Todex also works with goals and calendar blocks. Agents can’t delete Spaces or change settings."
        />
      </SettingsGroup>
    </>
  );
}
