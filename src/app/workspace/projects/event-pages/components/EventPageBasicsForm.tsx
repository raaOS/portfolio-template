import SmoothSelect from '@/components/ui/SmoothSelect';
import type { ExplorerFolder } from '@/types/explorer';
import type { EventPageStatus } from '@/types/event-page';
import type { EventPageForm } from '../eventPageForm';

interface EventPageBasicsFormProps {
  form: EventPageForm;
  folders: ExplorerFolder[];
  onFolderChange: (folderId: string) => void;
  onUpdateForm: <K extends keyof EventPageForm>(key: K, value: EventPageForm[K]) => void;
}

export default function EventPageBasicsForm({
  form,
  folders,
  onFolderChange,
  onUpdateForm,
}: EventPageBasicsFormProps) {
  return (
    <div className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm">
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Folder Explorer
          </span>
          <div className="mt-1">
            <SmoothSelect
              size="md"
              ariaLabel="Folder Explorer"
              value={form.folderId}
              options={[
                { value: '', label: 'Pilih folder' },
                ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
              ]}
              onChange={(folderId) => onFolderChange(folderId)}
            />
          </div>
        </div>

        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Status
          </span>
          <div className="mt-1">
            <SmoothSelect
              size="md"
              ariaLabel="Status event page"
              value={form.status}
              options={[
                { value: 'published', label: 'Published' },
                { value: 'draft', label: 'Draft' },
              ]}
              onChange={(status) => onUpdateForm('status', status as EventPageStatus)}
            />
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Judul</span>
          <input
            value={form.title}
            onChange={(event) => onUpdateForm('title', event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Event Kampus Merdeka"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Subtitle
          </span>
          <input
            value={form.subtitle}
            onChange={(event) => onUpdateForm('subtitle', event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Dokumentasi desain, persiapan, dan acara"
          />
        </label>

        <label className="block lg:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Peran / fokus
          </span>
          <input
            value={form.role}
            onChange={(event) => onUpdateForm('role', event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Desain kebutuhan event, dokumentasi visual, dan publikasi progres"
          />
        </label>

        <label className="block lg:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Deskripsi landing page
          </span>
          <textarea
            value={form.description}
            onChange={(event) => onUpdateForm('description', event.target.value)}
            rows={5}
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Ceritakan ringkas konteks event, pekerjaan yang dibuat, dan hasil dokumentasinya."
          />
        </label>
      </div>
    </div>
  );
}
