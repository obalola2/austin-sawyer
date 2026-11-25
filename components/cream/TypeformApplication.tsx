"use client";

// The Typeform embedded INLINE in the Step 2 card on /. The only place the
// application form is mounted (lib/typeform.ts mountInlineApplication).
//
// Submitting fires the Lead and goes nowhere: the form's ending screen stays
// in the card. Only the QUALIFIED ending has a button, and clicking it sends
// the visitor to /confirmed?lead_id=… (lead_id only, never PII). Any other
// ending does nothing here, so the disqualified copy is read in place.
// NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF names the qualified ending; while
// it is unset every ending button counts as qualified.
//
// With NEXT_PUBLIC_TYPEFORM_ID unset the column shows `unsetNotice` instead of
// an empty box.

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { APPLICATION_FORMS, CONFIRMED_PATH, VENDORS } from "@/config/tracking";
import { getAttribution } from "@/lib/attribution";
import { mountInlineApplication } from "@/lib/typeform";
import { useFormMount } from "./useFormMount";

export default function TypeformApplication({ unsetNotice }: { unsetNotice: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const configured = APPLICATION_FORMS.vsl.typeformId !== "";

  useFormMount(ref, configured, (el) => {
    const qualifiedRef = VENDORS.typeformEndingQualifiedRef;
    if (!qualifiedRef && process.env.NODE_ENV !== "production") {
      console.warn(
        "[typeform] NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF is unset: every ending button is treated as the qualified ending."
      );
    }
    const unmount = mountInlineApplication("vsl", el, (endingRef) => {
      if (qualifiedRef && endingRef !== qualifiedRef) return;
      const leadId = getAttribution().lead_id;
      router.push(leadId ? `${CONFIRMED_PATH}?lead_id=${encodeURIComponent(leadId)}` : CONFIRMED_PATH);
    });
    el.dataset.formReady = "typeform";
    return unmount;
  });

  if (!configured) {
    return (
      <div className="d-form d-form--unset" data-application-form="unset">
        <p>{unsetNotice}</p>
      </div>
    );
  }

  return <div ref={ref} className="d-form" data-application-form="typeform" />;
}
