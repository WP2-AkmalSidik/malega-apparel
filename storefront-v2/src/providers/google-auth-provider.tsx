"use client";

import { GoogleOAuthProvider } from "@react-oauth/google";
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { memberService } from "@/services/member-service";

interface GoogleAuthContextValue {
  isGoogleEnabled: boolean;
  clientId: string;
}

const GoogleAuthAvailabilityContext = createContext<GoogleAuthContextValue>({
  isGoogleEnabled: false,
  clientId: "",
});

const ENV_GOOGLE_CLIENT_ID = (
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""
).trim();

export function useGoogleAuthAvailability(): GoogleAuthContextValue {
  return useContext(GoogleAuthAvailabilityContext);
}

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery({
    queryKey: ["customer-auth-config"],
    queryFn: () => memberService.getAuthConfig(),
    enabled: !ENV_GOOGLE_CLIENT_ID,
    staleTime: 10 * 60_000,
    retry: false,
  });

  const resolvedClientId = (
    ENV_GOOGLE_CLIENT_ID ||
    data?.google_client_id ||
    ""
  ).trim();
  const isGoogleEnabled = Boolean(resolvedClientId);

  if (!isGoogleEnabled) {
    return (
      <GoogleAuthAvailabilityContext.Provider
        value={{ isGoogleEnabled: false, clientId: "" }}
      >
        {children}
      </GoogleAuthAvailabilityContext.Provider>
    );
  }

  return (
    <GoogleAuthAvailabilityContext.Provider
      value={{ isGoogleEnabled: true, clientId: resolvedClientId }}
    >
      <GoogleOAuthProvider clientId={resolvedClientId}>
        {children}
      </GoogleOAuthProvider>
    </GoogleAuthAvailabilityContext.Provider>
  );
}
