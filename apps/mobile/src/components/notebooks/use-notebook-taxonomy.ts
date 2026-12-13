import { useQuery } from "@tanstack/react-query";
import { ExamType } from "@mentor/types";
import { fetchExamTaxonomy } from "../../lib/analysis-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale } from "../../providers/i18n-provider.js";

/**
 * The exam a mistake is filed under, with its subjects and topics. A link can name another exam than the
 * student's own (`linked`): that one is kept, but its subjects are not known here, so none are offered.
 */
export function useNotebookTaxonomy(linked?: string) {
  const { user } = useAuth();
  const { locale } = useLocale();
  const examType = user?.examType ?? ExamType.YKS;
  const variant = user?.examVariant ?? null;
  const { data, isError, refetch } = useQuery({ queryKey: ["exam-taxonomy", examType, variant, locale], queryFn: () => fetchExamTaxonomy(examType, variant) });
  const own = !linked || linked === data?.exam.id;
  return {
    examId: linked ?? data?.exam.id,
    subjects: own && data ? data.subjects : [],
    topics: own && data ? data.topics : [],
    failed: isError && !linked,
    retry: () => void refetch(),
  };
}
export type NotebookTaxonomy = ReturnType<typeof useNotebookTaxonomy>;
