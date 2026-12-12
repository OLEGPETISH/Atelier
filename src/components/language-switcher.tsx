"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTransition } from "react";

const languages = [
  { code: "ru", label: "RU" },
  { code: "ro", label: "RO" },
  { code: "en", label: "EN" },
] as const;

export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div
      aria-label="Выбрать язык"
      className="language-switcher"
      data-pending={isPending}
    >
      {languages.map((language) => (
        <button
          aria-current={locale === language.code ? "true" : undefined}
          aria-label={`Language: ${language.label}`}
          className="language-option"
          key={language.code}
          onClick={() => {
            startTransition(() => {
              router.replace(pathname, { locale: language.code });
            });
          }}
          type="button"
        >
          {language.label}
        </button>
      ))}
    </div>
  );
}
