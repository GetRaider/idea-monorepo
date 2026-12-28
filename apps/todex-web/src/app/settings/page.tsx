"use client";

import { Suspense, type ComponentType } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@repo/ui";

import {
  BoardIcon,
  CalendarIcon,
  ClockIcon,
  CounterIcon,
  KeyboardIcon,
  LayersIcon,
  LinkIcon,
  OrbitIcon,
  PersonIcon,
  SettingsIcon,
  SparkleIcon,
} from "@components/icons";
import { PageHeader, pageCanvasClassName } from "@components/shell";
import { useHydrated } from "@lib/use-hydrated";

import { AccountSettings } from "./account-settings";
import { AiSettings } from "./ai-settings";
import { CalendarSettings } from "./calendar-settings";
import { CountersSettings } from "./counters-settings";
import { ExecutionSettings } from "./execution-settings";
import { IntegrationsSettings } from "./integrations-settings";
import { PreferencesSettings } from "./preferences-settings";
import {
  SETTINGS_SECTIONS,
  settingsHref,
  settingsSection,
  type SettingsSectionId,
} from "./settings-sections";
import { ShortcutsSettings } from "./shortcuts-settings";
import { SpacesSettings } from "./spaces-settings";
import { WorkspaceSettings } from "./workspace-settings";

export default function SettingsPage() {
  const isHydrated = useHydrated();

  return (
    <main
      className={cn(
        "min-h-0 min-w-0 flex-1 overflow-auto",
        pageCanvasClassName,
      )}
    >
      <PageHeader title="Settings" />
      {isHydrated ? (
        <Suspense>
          <SettingsSections />
        </Suspense>
      ) : null}
    </main>
  );
}

function SettingsSections() {
  const active = settingsSection(useSearchParams(), window.location.hash);
  const { content: Content } = SECTION_VIEWS[active];

  return (
    <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav
        aria-label="Settings sections"
        className="flex flex-wrap gap-0.5 lg:sticky lg:top-0 lg:flex-col lg:flex-nowrap"
      >
        {SETTINGS_SECTIONS.map(({ id, label }) => {
          const { icon: Icon } = SECTION_VIEWS[id];
          return (
            <Link
              key={id}
              href={settingsHref(id)}
              aria-current={id === active ? "page" : undefined}
              className={cn(
                navLinkClassName,
                id === active &&
                  "bg-[linear-gradient(180deg,#1d1d21,#17171a)] text-foreground shadow-[inset_0_0_0_1px_#26262b,inset_0_1px_0_rgba(255,255,255,0.05)]",
              )}
            >
              <Icon size={15} />
              {label}
            </Link>
          );
        })}
        <span
          aria-hidden
          className="my-1.5 hidden h-px bg-[#222226] lg:block"
        />
        <Link href="/calendar/distribution" className={navLinkClassName}>
          <ClockIcon size={15} />
          Time distribution
        </Link>
      </nav>
      <div className="flex max-w-[720px] flex-col gap-4">
        <h2 className="mb-1 mt-1 text-lg font-semibold leading-tight">
          {SETTINGS_SECTIONS.find(({ id }) => id === active)?.label}
        </h2>
        <Content />
      </div>
    </div>
  );
}

const navLinkClassName =
  "flex min-h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-muted-foreground outline-none hover:bg-[#131315] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/20";

const SECTION_VIEWS: Record<SettingsSectionId, SectionView> = {
  account: { icon: PersonIcon, content: AccountSettings },
  workspace: { icon: BoardIcon, content: WorkspaceSettings },
  preferences: { icon: SettingsIcon, content: PreferencesSettings },
  spaces: { icon: LayersIcon, content: SpacesSettings },
  calendar: { icon: CalendarIcon, content: CalendarSettings },
  execution: { icon: OrbitIcon, content: ExecutionSettings },
  counters: { icon: CounterIcon, content: CountersSettings },
  ai: { icon: SparkleIcon, content: AiSettings },
  integrations: { icon: LinkIcon, content: IntegrationsSettings },
  shortcuts: { icon: KeyboardIcon, content: ShortcutsSettings },
};

interface SectionView {
  icon: typeof PersonIcon;
  content: ComponentType;
}
