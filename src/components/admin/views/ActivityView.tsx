import { History } from "lucide-react";
import { FilterBar } from "@/components/admin/FilterBar";
import { ActivityList, actorOf } from "@/components/admin/lists";
import { AdminHeader, Card, EmptyPanel, Pager } from "@/components/admin/ui";
import { ACTION_LABEL } from "@/lib/admin/labels";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import type { ActivityItem, AdminAccount, Paged } from "@/lib/admin/types";
import { ADMIN_ACTIONS, type ActivityQuery } from "@/lib/validation/admin";

/*
  The activity log: who changed what, and when. It is written by the
  database itself (triggers), not by the site's code, so a change made
  through any route is recorded, and the log cannot be edited or cleared from
  here. Messages, replies and customers' personal details are never copied
  into it.
*/
export function ActivityView({
  data,
  query,
  admins,
  preview = false,
}: {
  data: Paged<ActivityItem>;
  query: ActivityQuery;
  admins: AdminAccount[];
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const here = `${base}/activity`;
  const filtersOn = Boolean(query.action || query.admin);
  const params = { action: query.action, admin: query.admin };

  return (
    <>
      <AdminHeader
        eyebrow="Audit trail"
        title="Activity logs"
        description={`${formatNumber(data.total)} ${data.total === 1 ? "entry" : "entries"}${filtersOn ? " match your filters" : " recorded"}. Written by the database, newest first.`}
      />

      <Card bodyClassName="space-y-4">
        <FilterBar
          fields={[
            {
              kind: "select",
              name: "action",
              label: "What happened",
              any: "Everything",
              options: ADMIN_ACTIONS.map((value) => ({
                value,
                label: ACTION_LABEL[value],
              })),
            },
            {
              kind: "select",
              name: "admin",
              label: "Who",
              any: "Anyone",
              options: admins.map((admin) => ({
                value: admin.id,
                label: admin.name?.trim() || admin.email || "Administrator",
              })),
            },
          ]}
        />
      </Card>

      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyPanel
            icon={<History className="size-7" strokeWidth={1.2} />}
            title={filtersOn ? "No entries match" : "Nothing recorded yet"}
            action={
              filtersOn ? { label: "Clear filters", href: here } : undefined
            }
          >
            {filtersOn
              ? "No log entry fits those filters."
              : "Every listing change, reply, status change and role change made from now on is recorded here automatically."}
          </EmptyPanel>
        ) : (
          <>
            <div className="border-ivory/10 relative hidden overflow-x-auto border md:block">
              <table className="w-full min-w-[48rem] text-left">
                <caption className="sr-only">Activity log</caption>
                <thead>
                  <tr className="border-ivory/10 text-muted border-b text-[0.65rem] tracking-[0.16em] uppercase">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      When
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Action
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      What
                    </th>
                    <th scope="col" className="px-5 py-4 font-semibold">
                      By
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ivory/[0.06] divide-y">
                  {data.items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-ivory/[0.025] transition-colors"
                    >
                      <td className="text-muted px-5 py-3.5 text-xs whitespace-nowrap">
                        <time dateTime={item.createdAt}>
                          {formatDateTime(item.createdAt)}
                        </time>
                      </td>
                      <td className="tracking-luxe text-gold px-4 py-3.5 text-[0.65rem] font-semibold whitespace-nowrap uppercase">
                        {ACTION_LABEL[item.action] ?? item.action}
                      </td>
                      <td className="text-ivory px-4 py-3.5 text-sm leading-snug">
                        {item.description}
                      </td>
                      <td className="text-silver px-5 py-3.5 text-sm whitespace-nowrap">
                        {actorOf(item)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden">
              <ActivityList items={data.items} empty="" />
            </div>
          </>
        )}
        {data.items.length > 0 && data.pages > 1 && (
          <Pager
            page={data.page}
            pages={data.pages}
            total={data.total}
            basePath={here}
            params={params}
            noun="entries"
          />
        )}
      </div>
    </>
  );
}
