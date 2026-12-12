"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Upload } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { setWorkCover, submitWorkForReview } from "@/app/admin/(workspace)/works/actions";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const maxBytes = 8 * 1024 * 1024;
const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
type SavedImage = { id: string; url: string | null; isCover: boolean };

export function WorkImageUploader({ workId, versionId, initialImages = [] }: { workId: string; versionId: string; initialImages?: SavedImage[] }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [newImages, setNewImages] = useState<SavedImage[]>([]);
  const savedImages = [...initialImages, ...newImages];

  async function uploadImages() {
    setNotice("");
    setError("");
    if (!files.length) return setError("Выберите хотя бы одну фотографию.");
    const invalid = files.find((file) => !allowedTypes.has(file.type) || file.size > maxBytes || file.size === 0);
    if (invalid) return setError("Допустимы JPG, PNG, WebP или AVIF размером не более 8 МБ каждый.");

    setBusy(true);
    const supabase = createClient();
    const { data: existing, error: listError } = await supabase.from("work_images").select("id, is_cover, sort_order").eq("version_id", versionId).order("sort_order");
    if (listError) {
      setError("Не удалось проверить фотографии черновика. Обновите страницу и попробуйте снова.");
      setBusy(false);
      return;
    }

    let nextOrder = existing.reduce((max, image) => Math.max(max, image.sort_order), -1) + 1;
    let coverSet = existing.some((image) => image.is_cover);
    let uploaded = 0;
    for (const file of files) {
      const path = `${workId}/${versionId}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const { error: uploadError } = await supabase.storage.from("atelier-drafts").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setError("Не удалось загрузить фото. Проверьте соединение и доступ к черновику.");
        break;
      }
      const { data: imageRow, error: insertError } = await supabase.from("work_images").insert({ version_id: versionId, draft_path: path, is_cover: !coverSet, sort_order: nextOrder }).select("id").single();
      if (insertError || !imageRow) {
        await supabase.storage.from("atelier-drafts").remove([path]);
        setError("Фото загружено, но не удалось связать его с работой. Обновите страницу или обратитесь к администратору.");
        break;
      }
      setNewImages((current) => [...current, { id: imageRow.id, url: URL.createObjectURL(file), isCover: !coverSet }]);
      coverSet = true;
      nextOrder += 1;
      uploaded += 1;
    }

    if (uploaded) {
      setNotice(`Добавлено фотографий: ${uploaded}. ${files.length > uploaded ? "Остальные не загрузились." : "Первое фото выбрано обложкой."}`);
      setFiles((current) => current.slice(uploaded));
      if (inputRef.current) inputRef.current.value = "";
    }
    setBusy(false);
  }

  return (
    <section className="admin-panel admin-image-uploader">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">ФОТОГРАФИИ РАБОТЫ</p><h2>Покажите результат клиентам</h2></div></div>
      <div className="admin-image-uploader-body">
        <button className="admin-image-dropzone" type="button" onClick={() => inputRef.current?.click()}>
          <ImagePlus size={28} aria-hidden="true" />
          <strong>{files.length ? `Выбрано фото: ${files.length}` : "Выбрать фотографии"}</strong>
          <span>JPG, PNG, WebP или AVIF · до 8 МБ на фото · можно выбрать несколько</span>
        </button>
        <input ref={inputRef} accept="image/jpeg,image/png,image/webp,image/avif" className="admin-visually-hidden" multiple onChange={(event) => { setFiles(Array.from(event.target.files ?? [])); setError(""); setNotice(""); }} type="file" />
        {savedImages.length > 0 && <div className="admin-image-grid">{savedImages.map((image, index) => <article className="admin-image-card" key={image.id}>{image.url && <Image alt={`Фото работы ${index + 1}`} fill sizes="(max-width: 700px) 45vw, 220px" src={image.url} unoptimized={image.url.startsWith("blob:")} />}<div className="admin-image-card-footer">{image.isCover ? <span className="admin-cover-label">Обложка</span> : <form action={setWorkCover}><input name="versionId" type="hidden" value={versionId} /><input name="imageId" type="hidden" value={image.id} /><input name="workId" type="hidden" value={workId} /><button className="admin-cover-action" type="submit">Сделать обложкой</button></form>}</div></article>)}</div>}
        {files.length > 0 && <ul className="admin-selected-images">{files.map((file, index) => <li key={`${file.name}-${file.lastModified}-${index}`}>{file.name} <span>{(file.size / 1024 / 1024).toFixed(1)} МБ</span></li>)}</ul>}
        {error && <p aria-live="polite" className="form-error">{error}</p>}
        {notice && <p aria-live="polite" className="admin-inline-notice">{notice}</p>}
        <div className="admin-form-actions"><p>Фотографии хранятся в закрытом хранилище черновиков. Они станут публичными после одобрения работы.</p><button className="login-submit" disabled={busy || files.length === 0} onClick={uploadImages} type="button"><span>{busy ? "Загружаем…" : "Загрузить фотографии"}</span><Upload size={16} aria-hidden="true" /></button></div>
        <form action={submitWorkForReview} className="admin-submit-review"><input name="versionId" type="hidden" value={versionId} /><button className="admin-primary-button" disabled={busy || savedImages.length === 0} type="submit">Отправить на модерацию<Upload size={15} /></button><span>Отправка станет доступна после добавления фото и выбора обложки.</span></form>
        <Link className="login-action-link login-action-link-left" href="/admin/works">Вернуться к списку работ</Link>
      </div>
    </section>
  );
}
