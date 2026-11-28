"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/ui/page";
import { ApiPlans } from "./api-plans";
import { UsageAlerts } from "./usage-alerts";
import { UsageOverview } from "./usage-overview";

const TABS = ["usage", "plans", "alerts"] as const;
export type UsageTab = (typeof TABS)[number];

/** Settings › API usage: meter, plans and alerts for the paid API. */
export function UsagePage({ initialTab = "usage" }: { initialTab?: UsageTab }) {
  const t = useTranslations("usage");
  const [index, setIndex] = useState(Math.max(0, TABS.indexOf(initialTab)));

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <TabGroup selectedIndex={index} onChange={setIndex}>
        <TabList className="flex gap-1 border-b border-zinc-200 dark:border-white/10">
          {TABS.map((tab) => (
            <Tab
              key={tab}
              className="data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-brand-700 dark:data-selected:border-brand-500 dark:data-selected:text-brand-400 -mb-px border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 focus:outline-none data-focus:outline-2 dark:text-zinc-400 dark:hover:text-white"
            >
              {t(`tabs.${tab}`)}
            </Tab>
          ))}
        </TabList>
        <TabPanels className="mt-6">
          <TabPanel>
            <UsageOverview onChangePlan={() => setIndex(1)} />
          </TabPanel>
          <TabPanel>
            <ApiPlans />
          </TabPanel>
          <TabPanel>
            <UsageAlerts />
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </div>
  );
}
