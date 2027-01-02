import { HttpStatus } from "@nestjs/common";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { hasBlockedLanguage } from "../domain/forum-language.policy";

/** Every text a member publishes in the community passes here before it is stored. */
export function assertForumLanguage(...texts: Array<string | null | undefined>): void {
  if (texts.some((text) => text && hasBlockedLanguage(text))) {
    throw new DomainError(ErrorCode.FORUM_LANGUAGE_NOT_ALLOWED, HttpStatus.BAD_REQUEST);
  }
}
