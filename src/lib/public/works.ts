import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

type Locale = (typeof routing.locales)[number];
type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

type Translation = { locale: string; slug?: string; title?: string; description?: string; name?: string };
type ImageRow = { published_path: string | null; is_cover: boolean; sort_order: number };
type VersionRow = {
  id: string;
  work_id: string;
  category_id: string;
  team_member_id: string | null;
  master_name?: string | null;
  work_translations?: Translation[];
  work_images?: ImageRow[];
};
type CategoryRow = { id: string; slug: string; category_translations?: Translation[] };
type TeamRow = { id: string; team_member_translations?: Translation[] };

export type PublicWork = {
  id: string;
  slug: string;
  title: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  masterName: string | null;
  images: string[];
};

export type PublicCategory = { slug: string; name: string };

function chooseTranslation<T extends Translation>(translations: T[] | null | undefined, locale: Locale) {
  return translations?.find((item) => item.locale === locale)
    ?? translations?.find((item) => item.locale === "ru")
    ?? translations?.[0]
    ?? null;
}

export async function getActiveCategories(locale: Locale): Promise<PublicCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories")
    .select("slug, category_translations(locale, name)")
    .eq("is_active", true)
    .order("sort_order");
  if (error) {
    console.error("Atelier public categories could not be loaded", { code: error.code });
    return [];
  }
  return ((data ?? []) as unknown as (CategoryRow & { slug: string })[]).map((category) => ({
    slug: category.slug,
    name: chooseTranslation(category.category_translations, locale)?.name ?? category.slug,
  }));
}

function makeWork(version: VersionRow, locale: Locale, categories: CategoryRow[], team: TeamRow[], supabase: SupabaseClient): PublicWork | null {
  const translation = chooseTranslation(version.work_translations, locale);
  const category = categories.find((item) => item.id === version.category_id);
  const categoryTranslation = chooseTranslation(category?.category_translations, locale);
  if (!translation?.slug || !translation.title || !category) return null;

  const member = version.team_member_id ? team.find((item) => item.id === version.team_member_id) : undefined;
  const memberTranslation = chooseTranslation(member?.team_member_translations, locale);
  // The URL is public only for files already copied into the published bucket.
  const images = (version.work_images ?? [])
    .filter((image): image is ImageRow & { published_path: string } => Boolean(image.published_path))
    .sort((left, right) => Number(right.is_cover) - Number(left.is_cover) || left.sort_order - right.sort_order)
    .map((image) => supabase.storage.from("atelier-published").getPublicUrl(image.published_path).data.publicUrl);

  return {
    id: version.work_id,
    slug: translation.slug,
    title: translation.title,
    description: translation.description ?? "",
    categorySlug: category.slug,
    categoryName: categoryTranslation?.name ?? category.slug,
    masterName: version.master_name ?? memberTranslation?.name ?? null,
    images,
  };
}

async function getLookupRows(versions: VersionRow[]) {
  const supabase = await createClient();
  const categoryIds = [...new Set(versions.map((version) => version.category_id))];
  const teamIds = [...new Set(versions.flatMap((version) => version.team_member_id ? [version.team_member_id] : []))];
  const [{ data: categories, error: categoryError }, { data: team, error: teamError }] = await Promise.all([
    categoryIds.length
      ? supabase.from("categories").select("id, slug, category_translations(locale, name)").in("id", categoryIds)
      : Promise.resolve({ data: [], error: null }),
    teamIds.length
      ? supabase.from("team_members").select("id, team_member_translations(locale, name)").in("id", teamIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (categoryError || teamError) console.error("Atelier public work details could not be loaded", { categoryCode: categoryError?.code, teamCode: teamError?.code });
  return {
    categories: (categories ?? []) as unknown as CategoryRow[],
    team: (team ?? []) as unknown as TeamRow[],
  };
}

export async function getPublishedWorks(locale: Locale): Promise<PublicWork[]> {
  const supabase = await createClient();
  const { data: works, error: worksError } = await supabase
    .from("works")
    .select("id, published_version_id, created_at")
    .not("published_version_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(60);
  if (worksError) {
    console.error("Atelier public work list could not be loaded", { code: worksError.code });
    return [];
  }
  const versionIds = (works ?? []).flatMap((work) => work.published_version_id ? [work.published_version_id] : []);
  if (!versionIds.length) return [];

  const { data: versionData, error: versionError } = await supabase
    .from("work_versions")
    .select("id, work_id, category_id, team_member_id, master_name, work_translations(locale, slug, title, description), work_images(published_path, is_cover, sort_order)")
    .in("id", versionIds)
    .eq("status", "published");
  if (versionError) {
    console.error("Atelier public work content could not be loaded", { code: versionError.code });
    return [];
  }
  const versions = (versionData ?? []) as unknown as VersionRow[];
  const lookup = await getLookupRows(versions);
  const byId = new Map(versions.map((version) => [version.id, version]));
  return versionIds.flatMap((id) => {
    const version = byId.get(id);
    const work = version ? makeWork(version, locale, lookup.categories, lookup.team, supabase) : null;
    return work ? [work] : [];
  });
}

export async function getPublishedWorkBySlug(locale: Locale, slug: string): Promise<PublicWork | null> {
  const supabase = await createClient();
  let { data: translation, error } = await supabase
    .from("work_translations")
    .select("version_id, locale, slug, title, description")
    .eq("locale", locale)
    .eq("slug", slug)
    .maybeSingle();
  if (!translation && locale !== "ru" && !error) {
    const result = await supabase.from("work_translations").select("version_id, locale, slug, title, description").eq("locale", "ru").eq("slug", slug).maybeSingle();
    translation = result.data;
    error = result.error;
  }
  if (error || !translation) return null;

  const { data: versionData, error: versionError } = await supabase
    .from("work_versions")
    .select("id, work_id, category_id, team_member_id, master_name, work_translations(locale, slug, title, description), work_images(published_path, is_cover, sort_order)")
    .eq("id", translation.version_id)
    .eq("status", "published")
    .maybeSingle();
  if (versionError || !versionData) return null;

  const version = versionData as unknown as VersionRow;
  const lookup = await getLookupRows([version]);
  return makeWork(version, locale, lookup.categories, lookup.team, supabase);
}
