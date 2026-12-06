import dynamic from "next/dynamic";

// Each provider is its own chunk, so the page only downloads the embed code
// for the one in use.
const IClosedApplication = dynamic(() => import("./IClosedApplication"));
const TypeformApplication = dynamic(() => import("./TypeformApplication"));

/**
 * The application form in Step 2 on /. `provider` is APPLICATION_PROVIDER
 * from config/tracking.ts: "iclosed" is live, "typeform" is the previous
 * inline Typeform, kept working behind the switch.
 */
export default function ApplicationForm({
  provider,
  unsetNotice,
  loadingNotice,
}: {
  provider: "typeform" | "iclosed";
  unsetNotice: string;
  loadingNotice: string;
}) {
  return provider === "iclosed" ? (
    <IClosedApplication unsetNotice={unsetNotice} loadingNotice={loadingNotice} />
  ) : (
    <TypeformApplication unsetNotice={unsetNotice} />
  );
}
