import IClosedApplication from "./IClosedApplication";
import TypeformApplication from "./TypeformApplication";

/**
 * The application form in Step 2 on /. `provider` is APPLICATION_PROVIDER
 * from config/tracking.ts: "typeform" is live, "iclosed" is a working stub.
 */
export default function ApplicationForm({
  provider,
  unsetNotice,
}: {
  provider: "typeform" | "iclosed";
  unsetNotice: string;
}) {
  return provider === "iclosed" ? (
    <IClosedApplication unsetNotice={unsetNotice} />
  ) : (
    <TypeformApplication unsetNotice={unsetNotice} />
  );
}
