"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";

const mimeExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function goToModeration(notice: string): never {
  redirect(`/admin/moderation?notice=${notice}`);
}

export async function reviewWork(formData: FormData): Promise<never> {
  const parsed = z.object({
    versionId: z.string().uuid(),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().trim().max(3000),
  }).safeParse({
    versionId: formData.get("versionId"),
    decision: formData.get("decision"),
    comment: formData.get("comment") ?? "",
  });
  if (!parsed.success) goToModeration("invalid");
  if (parsed.data.decision === "rejected" && !parsed.data.comment) goToModeration("comment-required");

  await requireAdminProfile();
  const supabase = await createClient();
  const { data: version, error: versionError } = await supabase
    .from("work_versions")
    .select("id, work_id, status")
    .eq("id", parsed.data.versionId)
    .maybeSingle();
  if (versionError || !version || version.status !== "pending") goToModeration("not-pending");

  const { data: imageRows, error: imagesError } = await supabase
    .from("work_images")
    .select("id, draft_path, is_cover, sort_order")
    .eq("version_id", version.id)
    .order("sort_order");
  if (imagesError) goToModeration("review-error");

  const publicPaths: string[] = [];
  const imageMappings: { image_id: string; published_path: string }[] = [];
  if (parsed.data.decision === "approved") {
    if (!imageRows?.length || imageRows.filter((image) => image.is_cover).length !== 1) goToModeration("missing-images");

    for (const image of imageRows) {
      const { data: downloaded, error: downloadError } = await supabase.storage.from("atelier-drafts").download(image.draft_path);
      if (downloadError || !downloaded) {
        await removePublicFiles(supabase, publicPaths);
        console.error("Atelier moderation image copy failed", { code: downloadError?.name ?? "empty-download" });
        goToModeration("image-copy-error");
      }
      const extension = mimeExtensions[downloaded.type];
      if (!extension || downloaded.size === 0 || downloaded.size > 8 * 1024 * 1024) {
        await removePublicFiles(supabase, publicPaths);
        goToModeration("invalid-image");
      }

      const publishedPath = `works/${version.work_id}/${version.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("atelier-published").upload(
        publishedPath,
        new Uint8Array(await downloaded.arrayBuffer()),
        { contentType: downloaded.type, cacheControl: "31536000", upsert: false },
      );
      if (uploadError) {
        await removePublicFiles(supabase, publicPaths);
        console.error("Atelier moderation public upload failed", { code: uploadError.name });
        goToModeration("image-copy-error");
      }
      publicPaths.push(publishedPath);
      imageMappings.push({ image_id: image.id, published_path: publishedPath });
    }
  }

  const { error: reviewError } = await supabase.rpc("review_work", {
    p_version_id: version.id,
    p_decision: parsed.data.decision,
    p_comment: parsed.data.comment || null,
    p_image_paths: imageMappings,
  });
  if (reviewError) {
    await removePublicFiles(supabase, publicPaths);
    console.error("Atelier moderation decision failed", { code: reviewError.code });
    goToModeration(reviewError.code === "42501" ? "forbidden" : "review-error");
  }

  goToModeration(parsed.data.decision === "approved" ? "approved" : "rejected");
}

async function removePublicFiles(supabase: Awaited<ReturnType<typeof createClient>>, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from("atelier-published").remove(paths);
  if (error) console.error("Atelier moderation cleanup failed", { code: error.name, fileCount: paths.length });
}
