// @vitest-environment jsdom
import { AdoptAccountLocale, ClearLocalePick } from "@/components/i18n/adopt-account-locale";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { SiteFooter } from "@/components/marketing/site-footer";
import { LOCALES } from "@/lib/i18n/config";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "../helpers/intl";

const refresh = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace }),
  usePathname: () => "/",
}));
const setLocale = vi.fn(async (_locale: string, _picked?: boolean) => {});
const clearLocalePick = vi.fn(async () => {});
vi.mock("@/lib/i18n/actions", () => ({
  setLocale: (...args: [string, boolean?]) => setLocale(...args),
  clearLocalePick: () => clearLocalePick(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("LanguageSwitcher", () => {
  it("names the current language in its accessible label", () => {
    renderWithIntl(<LanguageSwitcher />, { locale: "es" });
    expect(screen.getByTestId("language-switcher")).toHaveAccessibleName(
      "Cambiar idioma (actual: Español)",
    );
  });

  it("lists all eleven languages, each in its own script and direction", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LanguageSwitcher />);
    await user.click(screen.getByTestId("language-switcher"));
    for (const locale of LOCALES) {
      expect(screen.getByTestId(`language-option-${locale}`)).toHaveAttribute("lang", locale);
    }
    expect(screen.getByTestId("language-option-ar")).toHaveAttribute("dir", "rtl");
    expect(screen.getByTestId("language-option-ar")).toHaveTextContent("العربية");
    expect(screen.getByTestId("language-option-hi")).toHaveAttribute("dir", "ltr");
    expect(screen.getByTestId("language-option-en")).toHaveAttribute("aria-current", "true");
  });

  it("switches: stores the choice, then refreshes the server render", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LanguageSwitcher />);
    await user.click(screen.getByTestId("language-switcher"));
    await user.click(screen.getByTestId("language-option-ar"));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(setLocale).toHaveBeenCalledWith("ar");
  });

  it("drops a ?lang= from the address so the new choice isn't overridden", async () => {
    window.history.replaceState(null, "", "/pricing?lang=en&plan=pro#faq");
    const user = userEvent.setup();
    renderWithIntl(<LanguageSwitcher />);
    await user.click(screen.getByTestId("language-switcher"));
    await user.click(screen.getByTestId("language-option-es"));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/pricing?plan=pro#faq", { scroll: false }),
    );
    expect(refresh).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });

  it("is reachable from the marketing footer", () => {
    renderWithIntl(<SiteFooter />);
    expect(screen.getByTestId("language-switcher")).toBeInTheDocument();
  });
});

describe("AdoptAccountLocale", () => {
  it("turns the account's language into this device's cookie, then re-renders", async () => {
    renderWithIntl(<AdoptAccountLocale locale="ru" />);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(setLocale).toHaveBeenCalledWith("ru", false);
  });
});

describe("ClearLocalePick", () => {
  it("drops the pick marker once mounted", async () => {
    renderWithIntl(<ClearLocalePick />);
    await waitFor(() => expect(clearLocalePick).toHaveBeenCalledTimes(1));
  });
});
