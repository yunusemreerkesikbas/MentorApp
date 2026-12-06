import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AppAvailabilityDto } from "@mentor/types";
import { http } from "@mentor/api-client";
import { APP_AVAILABILITY_QUERY_KEY } from "../lib/session-cache.js";

interface AvailabilityContextValue {
  availability: AppAvailabilityDto | null;
  isLoading: boolean;
}

const AvailabilityContext = createContext<AvailabilityContextValue>({
  availability: null,
  isLoading: false,
});

export function AvailabilityProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useQuery({
    queryKey: APP_AVAILABILITY_QUERY_KEY,
    queryFn: () => http<AppAvailabilityDto>("/v1/app/availability"),
    staleTime: 60_000,
  });

  const value = useMemo<AvailabilityContextValue>(
    () => ({
      availability: data ?? null,
      isLoading,
    }),
    [data, isLoading],
  );

  return (
    <AvailabilityContext.Provider value={value}>
      {children}
    </AvailabilityContext.Provider>
  );
}

export function useAppAvailability(): AvailabilityContextValue {
  return useContext(AvailabilityContext);
}
