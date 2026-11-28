import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { BeakerIcon } from "@heroicons/react/20/solid";
import { PlusIcon } from "@heroicons/react/24/outline";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newReceipt");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]/receipts">) {
  const { id } = await params;
  return (
    <PageContainer>
      <PageHeader
        title="New GR"
        description="Choose the PO and enter what actually arrived. Partial receipts are fine."
      />

      <Section.Wrapper>
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_2fr]">
          <Section.Left
            title="Delivery note"
            subtitle="The supplier’s document is the source of truth for what arrived. Check the quantities against it."
          >
            <Section.Left.Content>
              Zerpto is a unified business operations platform designed for small and medium
              enterprises. It connects purchasing, sales, inventory, and finance into a single
              workflow so teams can move faster without losing visibility across the business. The
              platform is built around documents — purchase orders, invoices, payments, goods
              receipts — that flow from one team to the next. Each document is traceable back to its
              origin, making audits straightforward and reconciliation a matter of minutes rather
              than days. Vendors, customers, and items are shared across all modules. A vendor
              created in purchasing is immediately available in finance; an item defined in the
              catalog carries its cost and tax settings into every order line. There is no manual
              synchronisation between departments. Reports draw from the same live data as the
              transaction screens, so the numbers a manager sees in a dashboard match exactly what
              the accountant posted in the journal. Closing a period locks the entries without
              hiding them from view.
            </Section.Left.Content>
          </Section.Left>
          <Section.Wrapper>
            <Section.Right title="Ace Hardware" subtitle="This is the right panel.">
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>

            <Section.Right title="Receiving details" subtitle="This is the right panel.">
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>

            <Section.Right
              title="Purchase orders"
              subtitle="Pick one or more approved orders of this vendor; lines from all of them are combined below."
            >
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>

            <Section.Right
              title="Evidences"
              subtitle="Photos of the goods, packaging or damage. Optional."
            >
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>
          </Section.Wrapper>
        </div>
      </Section.Wrapper>
    </PageContainer>
  );
}
