// Contract test on the shipped Close mapping in config/tracking.ts.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  APPLICATION_FORMS,
  APPLICATION_PARAM_KEYS,
  APPLICATION_PROVIDER,
  META_EVENT_NAME,
  CONFIRMED_PATH,
  HIDDEN_FIELDS,
  HOME_CTA_SOURCES,
  ICLOSED_WEBHOOK_EVENTS,
  CLOSE_FIELDS,
  RELAY_FUNNELS,
  CLOSE_LEAD_STATUS_EVENTS,
  CLOSE_OPPORTUNITY_STATUS_EVENTS,
  CLOSE_RELAY_MAX_AGE_SECONDS,
  CLOSE_WEBHOOK_EVENTS,
  META_STANDARD_EVENTS,
} from "../config/tracking.ts";

describe("application forms", () => {
  it("three forms: vsl, bio, webinar", () => {
    assert.deepEqual(Object.keys(APPLICATION_FORMS), ["vsl", "bio", "webinar"]);
  });
  it("vsl (the inline form on /): the main env id, cta_source falls back to direct, first-touch landing_path", () => {
    const f = APPLICATION_FORMS.vsl;
    assert.equal(f.envKey, "NEXT_PUBLIC_TYPEFORM_ID");
    assert.equal(f.ctaSource, "direct");
    assert.equal(f.landingPath, null);
    assert.equal(f.submitEvent, null);
  });
  it("the home CTAs, the provider switch and the 16 hidden fields", () => {
    assert.deepEqual([...HOME_CTA_SOURCES], ["step1", "room", "included", "selective", "faq", "closer", "sticky"]);
    assert.equal(APPLICATION_PROVIDER, "iclosed");
    assert.equal(APPLICATION_PARAM_KEYS, HIDDEN_FIELDS);
    assert.equal(HIDDEN_FIELDS.length, 16);
    assert.equal(CONFIRMED_PATH, "/confirmed");
    assert.deepEqual([...HIDDEN_FIELDS].sort(), ["ad_id", "adset_id", "campaign_id", "cta_source", "event_id", "fbc", "fbclid", "fbp", "landing_path", "lead_id", "referrer", "utm_campaign", "utm_content", "utm_medium", "utm_source", "utm_term"]);
  });
  it("iClosed: contact stages → Lead / QualifiedLead / Disqualified, Call booked → Schedule, the rest log only", () => {
    assert.deepEqual(ICLOSED_WEBHOOK_EVENTS.map((e) => [e.hookType, e.status, e.metaEvent]), [
      ["Contact created", "Potential", "Lead"],
      ["Contact created", "Qualified", "QualifiedLead"],
      ["Contact created", "Disqualified", "Disqualified"],
      ["Call booked", null, "Schedule"],
      ["Call cancelled", null, null],
      ["Call rescheduled", null, null],
      ["Call outcome added", null, null],
      ["Outcome added", null, null],
    ]);
    assert.equal(META_STANDARD_EVENTS.has("QualifiedLead"), false);
    assert.equal(META_STANDARD_EVENTS.has("Schedule"), true);
  });
  it("cta_click goes to Meta as the custom event CtaClick", () => {
    assert.deepEqual(META_EVENT_NAME, { cta_click: "CtaClick" });
    assert.equal(META_STANDARD_EVENTS.has("CtaClick"), false);
  });
  it("webinar: cta_source webinar, landing_path /webinar, its own thank-you, WebinarRegistration on submit", () => {
    const f = APPLICATION_FORMS.webinar;
    assert.equal(f.envKey, "NEXT_PUBLIC_TYPEFORM_ID_WEBINAR");
    assert.equal(f.ctaSource, "webinar");
    assert.equal(f.landingPath, "/webinar");
    assert.equal(f.thankYouPath, "/webinar/thank-you");
    assert.equal(f.submitEvent, "WebinarRegistration");
    assert.equal(META_STANDARD_EVENTS.has(f.submitEvent), false, "custom, sent with trackCustom");
  });
  it("only the webinar form fires an extra submit event", () => {
    assert.equal(APPLICATION_FORMS.vsl.submitEvent, null);
    assert.equal(APPLICATION_FORMS.bio.submitEvent, null);
  });
});

describe("Close relay config", () => {
  it("subscribes to the two status-change activities and nothing else", () => {
    assert.deepEqual(CLOSE_WEBHOOK_EVENTS.map((e) => `${e.object_type}:${e.action}`), [
      "activity.lead_status_change:created",
      "activity.opportunity_status_change:created",
    ]);
  });
  it("lead statuses: Booked, Deposit Paid, Closed, No Show, NGMI, Opt-Out, and nothing else", () => {
    assert.deepEqual(Object.keys(CLOSE_LEAD_STATUS_EVENTS).sort(), [
      "Booked",
      "Closed",
      "Deposit Paid",
      "NGMI",
      "No Show",
      "Opt-Out",
    ]);
  });
  it("Booked → Schedule with content_name sales_call", () => {
    assert.deepEqual(CLOSE_LEAD_STATUS_EVENTS.Booked, { event: "Schedule", customData: { content_name: "sales_call" } });
  });
  it("Deposit Paid → DepositPaid, offer labels, no value", () => {
    const r = CLOSE_LEAD_STATUS_EVENTS["Deposit Paid"];
    assert.equal(r.event, "DepositPaid");
    assert.deepEqual(r.customData, { content_name: "qft_coaching", content_category: "high_ticket" });
    assert.equal(r.valueFromOpportunity, undefined);
  });
  it("Closed → Purchase (standard), value from the opportunity, offer labels, no constant", () => {
    const r = CLOSE_LEAD_STATUS_EVENTS.Closed;
    assert.equal(r.event, "Purchase");
    assert.deepEqual(r.customData, { content_name: "qft_coaching", content_category: "high_ticket" });
    assert.equal(r.valueFromOpportunity, true);
    assert.equal("value" in (r.customData ?? {}), false);
  });
  it("No Show → NoShow (custom), offer labels, no value", () => {
    assert.deepEqual(CLOSE_LEAD_STATUS_EVENTS["No Show"], {
      event: "NoShow",
      customData: { content_name: "qft_coaching", content_category: "high_ticket" },
    });
  });
  it("NGMI and Opt-Out → ONE event name, Disqualified (custom), told apart by content_type, no value", () => {
    assert.deepEqual(CLOSE_LEAD_STATUS_EVENTS.NGMI, {
      event: "Disqualified",
      customData: { content_name: "qft_coaching", content_category: "high_ticket", content_type: "dq" },
    });
    assert.deepEqual(CLOSE_LEAD_STATUS_EVENTS["Opt-Out"], {
      event: "Disqualified",
      customData: { content_name: "qft_coaching", content_category: "high_ticket", content_type: "opt_out" },
    });
  });
  it("the audience signals are custom events, never standard ones", () => {
    for (const label of ["No Show", "NGMI", "Opt-Out"]) {
      assert.equal(META_STANDARD_EVENTS.has(CLOSE_LEAD_STATUS_EVENTS[label].event), false, label);
    }
  });
  it("the opportunity table is empty", () => assert.deepEqual(CLOSE_OPPORTUNITY_STATUS_EVENTS, {}));
  it("every field id is a cf_ id and the verified Meta-identity ids are present", () => {
    for (const v of Object.values(CLOSE_FIELDS)) assert.match(v, /^cf_[A-Za-z0-9]+$/);
    assert.equal(CLOSE_FIELDS.fbc, "cf_lx4Pi6rYoLqnrg9hmcQ6q4JLZPfdP9ijR4yqpo0WrkZ");
    assert.equal(CLOSE_FIELDS.fbp, "cf_Dqs8GevJafl4F42updS1RJmQhS1gE3EYqi5EUFjlmGG");
    assert.equal(CLOSE_FIELDS.fbclid, "cf_P7woY9UCjOyGaXc9rVW3eqRDAmbzWzDmGZLd1HhjhlV");
    assert.equal(CLOSE_FIELDS.leadId, "cf_CkOuoSnFuSWK5xQTI5JB0UUgSHQkCMTGSaJ0pIOjvlG");
    assert.equal(CLOSE_FIELDS.eventId, "cf_kcmZB2PH2Pf5FUmUzfkGNbesjYGBF7ebBznINcQ63O8");
  });
  it("the filter is Funnel in Typeform | iClosed and the cutoff is 7 days", () => {
    assert.deepEqual([...RELAY_FUNNELS], ["Typeform", "iClosed"]);
    assert.equal(CLOSE_RELAY_MAX_AGE_SECONDS, 7 * 24 * 3600);
  });
});
