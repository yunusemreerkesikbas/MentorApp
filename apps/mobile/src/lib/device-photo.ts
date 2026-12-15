import { throwApiClientError } from "@mentor/api-client";
import { File, UploadType } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { usePreferencesStore } from "../stores/preferences.store.js";
import { photoMimeType } from "./photo-mime.js";
import { preparePhoto, type DevicePhoto, type PhotoLimits } from "./photo-preparation.js";

export type { DevicePhoto } from "./photo-preparation.js";

async function encodeJpeg(uri: string, maxEdge: number): Promise<DevicePhoto> {
  const context = ImageManipulator.manipulate(uri, { maxWidth: maxEdge, maxHeight: maxEdge });
  try {
    const image = await context.renderAsync();
    try {
      const file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      return { ...file, mimeType: "image/jpeg" };
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

export async function pickDevicePhoto(
  source: "camera" | "gallery", limits?: PhotoLimits & { allowsEditing?: boolean },
): Promise<DevicePhoto | null> {
  const options: Picker.ImagePickerOptions = {
    mediaTypes: ["images"], quality: 0.85, exif: false, allowsEditing: limits?.allowsEditing ?? false,
    preferredAssetRepresentationMode: Picker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  if (source === "camera" && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw new Error("permission");
  }
  const result = source === "camera"
    ? await Picker.launchCameraAsync(options)
    : await Picker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) throw new Error("format");
  const mimeType = photoMimeType(asset.mimeType, asset.uri);
  if (!limits && !mimeType) throw new Error("format");
  const photo = { uri: asset.uri, mimeType: mimeType ?? "", width: asset.width, height: asset.height };
  // Even in Compatible mode iOS can return HEIC originals and full-size PNG screenshots.
  return limits ? preparePhoto(photo, limits, devicePhotoSize, encodeJpeg) : photo;
}

export const devicePhotoSize = (photo: DevicePhoto) => new File(photo.uri).size;

/** One-use tickets expire. Send the raw file immediately, without an iOS background queue or a multipart wrapper. */
export async function putDevicePhoto(url: string, photo: DevicePhoto): Promise<boolean> {
  const { status, body } = await new File(photo.uri).upload(url, {
    httpMethod: "PUT", uploadType: UploadType.BINARY_CONTENT, sessionType: "foreground",
    headers: { "Content-Type": photo.mimeType, "Accept-Language": usePreferencesStore.getState().locale },
  });
  if (status >= 200 && status < 300) return true;
  if (status >= 400 && status < 600) await throwApiClientError(new Response(body, { status }));
  return false;
}
