import type { ZoneType } from "@mentor/types";
import { HashtagIcon } from "@solar-icons/react-native/linear/hashtag";
import { QuestionCircleIcon } from "@solar-icons/react-native/linear/question-circle";
import { VolumeLoudIcon } from "@solar-icons/react-native/linear/volume-loud";

/** What kind of room it is: a megaphone for announcements, a question mark for Q&A, # for the rest. */
export function ZoneIcon({ type, size, color }: { type: ZoneType; size: number; color: string }) {
  const Icon = type === "ANNOUNCEMENT" ? VolumeLoudIcon : type === "QA" ? QuestionCircleIcon : HashtagIcon;
  return <Icon size={size} color={color} strokeWidth={1.75} />;
}
