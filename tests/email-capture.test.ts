import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  emailCaptureMarkup,
  EMAIL_ENDPOINT,
  setEmailEndpoint,
  submitEmail,
} from "../src/ui/emailCapture.ts";
import { clearEvents, recentEvents } from "../src/analytics/events.ts";
import { resetFlags, setFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { parse } from "./helpers.ts";

let root: HTMLElement;

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  clearEvents();
  setEmailEndpoint(null);
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
});
afterEach(() => {
  resetFlags();
  setEmailEndpoint(null);
});

function enable(): void {
  setFlags({ emailCapture: true });
  setEmailEndpoint("https://example.test/subscribe");
}

describe("v1 collects nothing", () => {
  test("ships with no endpoint configured", () => {
    expect(EMAIL_ENDPOINT).toBeNull();
  });

  test("renders no form, because the flag is off and there is no endpoint", () => {
    expect(emailCaptureMarkup()).toBe("");
  });

  test("renders no form even with the flag on, while no endpoint is set", () => {
    setFlags({ emailCapture: true });
    expect(emailCaptureMarkup()).toBe("");
  });

  test("the builder shows no email field", () => {
    mount(root);
    expect(root.querySelector('input[type="email"]')).toBeNull();
  });
});

describe("the form, once it is switched on", () => {
  test("renders with a labelled email field and a submit button", () => {
    enable();
    const doc = parse(emailCaptureMarkup());
    const input = doc.querySelector<HTMLInputElement>('input[type="email"]');
    expect(input).not.toBeNull();
    expect(doc.querySelector(`label[for="${input?.id}"]`)).not.toBeNull();
    expect(doc.querySelector('[data-action="email"]')).not.toBeNull();
  });

  test("says plainly what the address is used for", () => {
    enable();
    expect(parse(emailCaptureMarkup()).textContent).toContain("We store your address only to send you this program.");
  });

  test("appears in the builder", () => {
    enable();
    mount(root);
    expect(root.querySelector('input[type="email"]')).not.toBeNull();
  });
});

describe("submitEmail", () => {
  test("rejects something that is not an address, without a request", () => {
    enable();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    return expect(submitEmail("nope", "program")).resolves.toBe("invalid")
      .then(() => expect(fetchSpy).not.toHaveBeenCalled());
  });

  test("reports unavailable and sends nothing when no endpoint is configured", async () => {
    setFlags({ emailCapture: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(submitEmail("a@b.test", "program")).resolves.toBe("unavailable");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("posts the address and the program to the endpoint", async () => {
    enable();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    await expect(submitEmail("a@b.test", "my program")).resolves.toBe("sent");
    expect(fetchSpy).toHaveBeenCalledOnce();
    const body = String(fetchSpy.mock.calls[0]?.[1]?.body);
    expect(body).toContain("a@b.test");
    expect(body).toContain("my program");
  });

  test("records email_captured carrying no address", async () => {
    enable();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await submitEmail("a@b.test", "program");
    const event = recentEvents().at(-1);
    expect(event?.name).toBe("email_captured");
    expect(JSON.stringify(event?.props)).not.toContain("a@b.test");
  });

  test("writes nothing about the address to storage", async () => {
    enable();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await submitEmail("a@b.test", "program");
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      expect(String(localStorage.getItem(key ?? ""))).not.toContain("a@b.test");
    }
  });

  test("reports unavailable rather than throwing when the request fails", async () => {
    enable();
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    await expect(submitEmail("a@b.test", "program")).resolves.toBe("unavailable");
  });

  test("reports unavailable on a server error", async () => {
    enable();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));
    await expect(submitEmail("a@b.test", "program")).resolves.toBe("unavailable");
    expect(recentEvents().map((e) => e.name)).not.toContain("email_captured");
  });

  test("sends nothing while the flag is off", async () => {
    setEmailEndpoint("https://example.test/subscribe");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(submitEmail("a@b.test", "program")).resolves.toBe("unavailable");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
