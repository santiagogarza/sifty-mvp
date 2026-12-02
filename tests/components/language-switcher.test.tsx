// @vitest-environment jsdom
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { SiteFooter } from "@/components/marketing/site-footer";
import { LOCALES } from "@/lib/i18n/config";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "../helpers/intl";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
}));
const setLocale = vi.fn(async (_locale: string) => {});
vi.mock("@/lib/i18n/actions", () => ({
  setLocale: (locale: string) => setLocale(locale),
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

  it("is reachable from the marketing footer", () => {
    renderWithIntl(<SiteFooter />);
    expect(screen.getByTestId("language-switcher")).toBeInTheDocument();
  });
});
