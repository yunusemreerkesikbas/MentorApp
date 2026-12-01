import { http } from "@mentor/api-client";
import type { Paginated, ReportStatus, ReportView, ZoneMemberStatus, ZoneMemberView, ZoneView } from "@mentor/types";
import { forumReportRestorePath } from "./community-view.js";

const zonePath = (id: string) => `/v1/forum/zones/${encodeURIComponent(id)}`;

export function getForumZone(slug: string): Promise<ZoneView> {
  return http<ZoneView>(zonePath(slug));
}

export function listZoneMembers(zoneId: string, status: ZoneMemberStatus): Promise<ZoneMemberView[]> {
  return http<ZoneMemberView[]>(`${zonePath(zoneId)}/members?status=${status}`);
}

export function reviewZoneMember(zoneId: string, userId: string, approve: boolean): Promise<void> {
  return http<void>(`${zonePath(zoneId)}/members/${encodeURIComponent(userId)}/approve`, {
    method: "POST",
    body: JSON.stringify({ approve }),
  });
}

export function removeZoneMember(zoneId: string, userId: string): Promise<void> {
  return http<void>(`${zonePath(zoneId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export function listZoneReports(
  zoneId: string,
  status: ReportStatus,
  page: number,
): Promise<Paginated<ReportView>> {
  return http<Paginated<ReportView>>(`${zonePath(zoneId)}/reports?status=${status}&page=${page}`);
}

export function resolveZoneReport(reportId: string, action: "HIDE" | "DISMISS"): Promise<void> {
  return http<void>(`/v1/forum/reports/${encodeURIComponent(reportId)}/resolve`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export function restoreForumContent(report: Pick<ReportView, "targetType" | "targetId">): Promise<void> {
  return http<void>(forumReportRestorePath(report), { method: "POST" });
}
