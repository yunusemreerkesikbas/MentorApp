import { http } from "@mentor/api-client";
import type { CreateNotebookInput, NotebookEntryDto, NotebookContentsDto, NotebookDto, NotebookImageUploadUrlDto, NotebookOverviewDto, NotebookPageDoc, NotebookPageDto, NotebookSummaryDto, Paginated, UpdateNotebookInput } from "@mentor/types";
import { NOTEBOOK_IMAGE_MAX_BYTES, NOTEBOOK_IMAGE_MIMES, type AttachmentInput } from "@mentor/validation";
import { getApiBaseUrl } from "./env.js";
import { devicePhotoSize, pickDevicePhoto, putDevicePhoto } from "./device-photo.js";
import { withDeadline } from "./with-deadline.js";

const desk = "/v1/coaching/notebooks";
const mistake = "/v1/coaching/notebook";
const bookPath = (id?: string) => id ? desk + "/" + encodeURIComponent(id) : mistake;
export const listBooks = (page: number) => http<Paginated<NotebookSummaryDto>>(desk + "?page=" + page + "&pageSize=12");
export async function getBook(id?: string): Promise<NotebookSummaryDto & { dueCount?: number }> {
  if (id) {
    const book = await http<NotebookDto>(bookPath(id));
    // The desk opens the mistake book by id too, but only its overview carries the review count.
    if (book.kind !== "MISTAKE") return book;
  }
  const overview = await http<NotebookOverviewDto>(mistake);
  return { ...overview.notebook, limits: overview.limits, dueCount: overview.dueCount };
}
export const createBook = (input: CreateNotebookInput) => http<NotebookDto>(desk, { method: "POST", body: JSON.stringify(input) });
export const updateBook = (id: string, input: UpdateNotebookInput) => http<NotebookDto>(bookPath(id), { method: "PATCH", body: JSON.stringify(input) });
export const deleteBook = (id: string) => http<void>(bookPath(id), { method: "DELETE" });
export const getContents = (id?: string) => http<NotebookContentsDto>(bookPath(id) + "/contents");
export const getPage = (page: number, id?: string) => http<NotebookPageDto>(bookPath(id) + "/pages/" + page);
/** Pages are saved one after another: a save that never ends would hold back every later one. */
export const putPage = (page: number, doc: NotebookPageDoc, id?: string) =>
  withDeadline(signal => http<NotebookPageDto>(bookPath(id) + "/pages/" + page, { method: "PUT", body: JSON.stringify({ doc }), signal }));
const notebookImageUri = (url: string) => new URL(url, getApiBaseUrl()).toString();

export const uploadPagePhoto = (source: "camera" | "gallery") => uploadNotebookPhoto(source, "page");

/** A page layer passes `purpose: "page"`; an entry's question or solution photo passes none, as on the web. */
export async function uploadNotebookPhoto(source: "camera" | "gallery", purpose?: "page") {
  const photo = await pickDevicePhoto(source, {
    allowsEditing: purpose !== "page", maxBytes: NOTEBOOK_IMAGE_MAX_BYTES, maxEdge: 2048, allowWebp: true,
  });
  if (!photo) return null;
  if (!NOTEBOOK_IMAGE_MIMES.some((mime) => mime === photo.mimeType)) throw new Error("unsupported_image");
  if (devicePhotoSize(photo) > NOTEBOOK_IMAGE_MAX_BYTES) throw new Error("photo_too_large");
  const ticket = await http<NotebookImageUploadUrlDto>(mistake + "/entries/image-upload-url", {
    method: "POST", body: JSON.stringify({ contentType: photo.mimeType, purpose }),
  });
  if (!(await putDevicePhoto(notebookImageUri(ticket.uploadUrl), photo))) throw new Error("photo_upload_failed");
  return { ...photo, key: ticket.key };
}

/** Links a posted community question back to its mistake card (web `linkNotebookThread`). */
export const linkNotebookThread = (id: string, threadId: string) => http<NotebookEntryDto>(
  mistake + "/entries/" + encodeURIComponent(id) + "/community-thread", { method: "POST", body: JSON.stringify({ threadId }) });

/** The card photo is already stored: the server copies it into the forum, nothing is uploaded. */
export const copyNotebookPhoto = (sourceKey: string) => http<AttachmentInput>(
  "/v1/forum/attachments/copy", { method: "POST", body: JSON.stringify({ sourceKey }) });
