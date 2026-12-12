"use client";

import { Trash2 } from "lucide-react";
import { deleteWork } from "@/app/admin/(workspace)/works/actions";

export function DeleteWorkForm({ workId, title }: { workId: string; title: string }) {
  return (
    <form action={deleteWork} onSubmit={(event) => {
      if (!window.confirm(`Удалить работу «${title}» вместе со всеми версиями, историей проверки и фотографиями? Это действие нельзя отменить.`)) {
        event.preventDefault();
      }
    }}>
      <input name="workId" type="hidden" value={workId} />
      <button aria-label={`Удалить работу ${title}`} className="work-delete-button" title="Удалить работу" type="submit">
        <Trash2 aria-hidden="true" size={15} />
      </button>
    </form>
  );
}
