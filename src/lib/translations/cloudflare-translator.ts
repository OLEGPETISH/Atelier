const model = "@cf/meta/m2m100-1.2b";

type CloudflareTranslationResponse = {
  success?: boolean;
  errors?: { message?: string }[];
  result?: { translated_text?: string };
};

export type WorkTranslation = {
  ro: { title: string; description: string };
  en: { title: string; description: string };
};

export function isCloudflareTranslatorConfigured() {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
}

async function translateText(text: string, targetLanguage: "ro" | "en"): Promise<string> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw new Error("Cloudflare Workers AI is not configured");

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, source_lang: "ru", target_lang: targetLanguage }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    },
  );

  if (!response.ok) throw new Error(`Cloudflare Workers AI returned ${response.status}`);
  const result = (await response.json()) as CloudflareTranslationResponse;
  const translatedText = result.result?.translated_text;
  if (result.success === false || typeof translatedText !== "string" || !translatedText.trim()) {
    throw new Error("Cloudflare Workers AI returned an unexpected translation response");
  }
  return translatedText.trim();
}

export async function translateWorkFromRussian(title: string, description: string): Promise<WorkTranslation | null> {
  if (!isCloudflareTranslatorConfigured()) return null;

  const [titleRo, titleEn, descriptionRo, descriptionEn] = await Promise.all([
    translateText(title, "ro"),
    translateText(title, "en"),
    description ? translateText(description, "ro") : Promise.resolve(""),
    description ? translateText(description, "en") : Promise.resolve(""),
  ]);

  return {
    ro: { title: titleRo, description: descriptionRo },
    en: { title: titleEn, description: descriptionEn },
  };
}
