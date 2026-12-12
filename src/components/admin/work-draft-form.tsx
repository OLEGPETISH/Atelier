"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createWorkDraft, type CreateWorkState } from "@/app/admin/(workspace)/works/actions";

type Option = { id: string; name: string };

const initialState: CreateWorkState = {};

export function WorkDraftForm({ categories, initialValues, translatorConfigured }: { categories: Option[]; initialValues?: { workId: string; versionId: string; categoryId: string; masterName: string; title: string; description: string }; translatorConfigured: boolean }) {
  const [state, action, pending] = useActionState(createWorkDraft, initialState);

  return (
    <form action={action} className="admin-panel admin-work-form">
      {initialValues && <><input name="workId" type="hidden" value={initialValues.workId} /><input name="versionId" type="hidden" value={initialValues.versionId} /></>}
      <div className="admin-panel-heading">
        <div><p className="admin-eyebrow">ЧЕРНОВИК · ВИДЕН ТОЛЬКО КОМАНДЕ</p><h2>Основные сведения</h2></div>
      </div>

      <div className="admin-form-fields">
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="categoryId">Категория</label>
            <select defaultValue={initialValues?.categoryId ?? ""} id="categoryId" name="categoryId" required>
              <option disabled value="">Выберите категорию</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="masterName">Имя мастера</label>
            <input autoComplete="name" defaultValue={initialValues?.masterName ?? ""} id="masterName" maxLength={120} name="masterName" placeholder="Введите имя мастера" />
          </div>
        </div>

        <div className="admin-field">
          <label htmlFor="titleRu">Название работы <span className="admin-required">обязательно</span></label>
          <input autoComplete="off" defaultValue={initialValues?.title ?? ""} id="titleRu" maxLength={180} name="titleRu" required />
        </div>
        <div className="admin-field">
          <label htmlFor="descriptionRu">Описание работы</label>
          <textarea defaultValue={initialValues?.description ?? ""} id="descriptionRu" maxLength={10000} name="descriptionRu" rows={6} />
        </div>
        <p className="admin-translation-note">{translatorConfigured ? "Заполняйте только русский текст. После сохранения сайт автоматически переведёт его на румынский и английский." : "Заполняйте только русский текст. Пока автоматический перевод не настроен, посетителям будет показан русский текст."}</p>

        {state.error && <p aria-live="polite" className="form-error">{state.error}</p>}
        {!categories.length && <p className="admin-inline-notice">Сначала добавьте хотя бы одну активную категорию.</p>}
        <div className="admin-form-actions">
          <p>После сохранения вы сможете сразу добавить фотографии работы.</p>
          <Button className="login-submit" disabled={pending || !categories.length} type="submit">
            <span>{pending ? "Сохраняем…" : initialValues ? "Сохранить изменения" : "Сохранить черновик"}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </form>
  );
}
