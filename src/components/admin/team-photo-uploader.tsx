"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveTeamPhoto } from "@/app/admin/(workspace)/team/actions";

const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

export function TeamPhotoUploader({ memberId, currentUrl }: { memberId: string; currentUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload() {
    setError("");
    if (!file || !(file.type in extensions) || file.size < 1 || file.size > 8 * 1024 * 1024) {
      setError("Выберите JPG, PNG, WebP или AVIF размером до 8 МБ.");
      return;
    }
    setBusy(true);
    const targetPath = `${memberId}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const { error: uploadError } = await createClient().storage.from("atelier-team").upload(targetPath, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      setError("Не удалось загрузить фото. Проверьте миграцию хранилища и права администратора.");
      setBusy(false);
      return;
    }
    setPath(targetPath);
    setBusy(false);
  }

  return <div className="team-photo-admin">
    {currentUrl && <div className="team-photo-preview"><Image alt="Текущая фотография сотрудника" fill sizes="96px" src={currentUrl} /></div>}
    <button className="admin-image-dropzone team-photo-dropzone" type="button" onClick={() => inputRef.current?.click()}><ImagePlus size={23} /><strong>{file?.name ?? "Выбрать фото мастера"}</strong><span>JPG, PNG, WebP или AVIF · не более 8 МБ</span></button>
    <input ref={inputRef} accept="image/jpeg,image/png,image/webp,image/avif" className="admin-visually-hidden" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPath(""); setError(""); }} type="file" />
    {error && <p className="form-error">{error}</p>}
    <div className="team-photo-actions"><button className="admin-primary-button" disabled={busy || !file} onClick={upload} type="button"><Upload size={14} />{busy ? "Загружаем…" : "Загрузить фотографию"}</button><form action={saveTeamPhoto}><input name="memberId" type="hidden" value={memberId} /><input name="path" type="hidden" value={path} /><button className="admin-primary-button" disabled={!path} type="submit">Сохранить фотографию</button></form></div>
  </div>;
}
