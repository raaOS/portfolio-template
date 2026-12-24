'use client';

import { useId, useState } from 'react';
import {
  ChevronLeft,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { Project } from '@/types/projects';
import WorkspaceOverlay from './Overlay';
import MediaPreview from './MediaPreview';
import AdminFileUpload from '@/app/workspace/components/AdminFileUpload';

type AddView = 'menu' | 'image' | 'project' | 'ai';

interface AddSheetProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  defaultProjectId?: string;
  isAiGenerating: boolean;
  onAddImage: (url: string) => void;
  onAddProject: (projectId: string, text: string) => void;
  onGenerateAI: (topic: string, count: number) => Promise<boolean>;
}

const AI_COUNTS = [2, 3, 4, 5, 6, 7, 8, 10];

/**
 * Bottom sheet `+` composer: Gambar, Link Project, Generate dengan AI.
 * Di desktop muncul sebagai dialog tengah dengan isi yang sama.
 * Isi di-mount ulang tiap kali sheet dibuka agar state lokal selalu bersih.
 */
export default function AddSheet(props: AddSheetProps) {
  if (!props.open) return null;
  return <AddSheetContent {...props} />;
}

function AddSheetContent({
  onClose,
  projects,
  defaultProjectId,
  isAiGenerating,
  onAddImage,
  onAddProject,
  onGenerateAI,
}: AddSheetProps) {
  const titleId = useId();
  const [view, setView] = useState<AddView>('menu');
  const [projectId, setProjectId] = useState('');
  const [caption, setCaption] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(4);
  const [isGenerating, setIsGenerating] = useState(false);

  const selectedProject = projects.find((project) => project.id === projectId) || null;

  const openProjectView = () => {
    const match =
      projects.find((project) => project.id === defaultProjectId || project.slug === defaultProjectId) ||
      projects[0] ||
      null;
    setProjectId(match?.id || '');
    setCaption('');
    setView('project');
  };

  const busy = isGenerating || isAiGenerating;

  const handleGenerate = async () => {
    const cleanTopic = topic.trim();
    if (!cleanTopic || busy) return;
    setIsGenerating(true);
    try {
      const ok = await onGenerateAI(cleanTopic, count);
      if (ok) onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInsertProject = () => {
    if (!projectId) return;
    onAddProject(projectId, caption.trim());
    onClose();
  };

  return (
    <WorkspaceOverlay
      open
      onClose={onClose}
      align="sheet"
      ariaLabelledBy={titleId}
      panelClassName="wsw-add-panel"
    >
      <header className="wsw-sheet-head">
        {view === 'menu' ? (
          <h2 id={titleId} className="wsw-sheet-title">
            Tambah konten
          </h2>
        ) : (
          <button type="button" className="wsw-add-back" onClick={() => setView('menu')}>
            <ChevronLeft size={16} aria-hidden="true" />
            Kembali
          </button>
        )}
        <button
          type="button"
          className="wsw-sheet-close"
          aria-label="Tutup panel tambah konten"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      {view === 'menu' ? (
        <div className="wsw-add-body">
          <div className="wsw-action-list">
            <button type="button" className="wsw-action-item" onClick={() => setView('image')}>
              <ImageIcon aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Gambar</span>
                <span className="wsw-action-item-desc">
                  Unggah foto atau video pendek sebagai gelembung chat.
                </span>
              </span>
            </button>
            <button type="button" className="wsw-action-item" onClick={openProjectView}>
              <FolderKanban aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Link Project</span>
                <span className="wsw-action-item-desc">
                  Tampilkan kartu cover project dari portofolio.
                </span>
              </span>
            </button>
            <button type="button" className="wsw-action-item" onClick={() => setView('ai')}>
              <Wand2 aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Generate dengan AI</span>
                <span className="wsw-action-item-desc">
                  Susun alur percakapan dari topik dan jumlah pesan.
                </span>
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {view === 'image' ? (
        <div className="wsw-add-body">
          <div className="wsw-field">
            <span className="wsw-label">Gambar untuk gelembung</span>
            <p className="wsw-hint">
              File diunggah ke penyimpanan media dan baru tersimpan di kontak setelah kamu menekan
              Simpan.
            </p>
          </div>
          <div className="wsw-upload-box">
            <AdminFileUpload
              folder="assets/testimonials"
              multiple={false}
              accept="image/*,video/*"
              maxSize={25}
              variant="button"
              buttonLabel="Pilih gambar dari perangkat"
              onUpload={(urls) => {
                if (urls[0]) {
                  onAddImage(urls[0]);
                  onClose();
                }
              }}
            />
          </div>
        </div>
      ) : null}

      {view === 'project' ? (
        <div className="wsw-add-body">
          {projects.length === 0 ? (
            <div className="wsw-state">
              <p className="wsw-state-title">Belum ada project</p>
              <p className="wsw-state-desc">
                Tambahkan project di menu Projects terlebih dahulu untuk menyisipkan kartunya di
                chat.
              </p>
            </div>
          ) : (
            <>
              <div className="wsw-field">
                <label className="wsw-label" htmlFor="wsw-add-project-select">
                  Pilih project
                </label>
                <select
                  id="wsw-add-project-select"
                  className="wsw-select"
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                      {project.client ? ` — ${project.client}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {selectedProject ? (
                <div className="wsw-project-preview">
                  <span className="wsw-project-preview-cover">
                    <MediaPreview
                      src={selectedProject.cover}
                      alt={`Cover ${selectedProject.title}`}
                      fallbackLabel="Cover tidak tersedia"
                      fallbackIcon="project"
                    />
                  </span>
                  <span className="wsw-project-preview-meta">
                    <span className="wsw-project-preview-title">{selectedProject.title}</span>
                    {selectedProject.client ? (
                      <span className="wsw-project-preview-client">{selectedProject.client}</span>
                    ) : null}
                  </span>
                </div>
              ) : null}

              <div className="wsw-field">
                <label className="wsw-label" htmlFor="wsw-add-project-caption">
                  Teks pesan (opsional)
                </label>
                <input
                  id="wsw-add-project-caption"
                  type="text"
                  className="wsw-input"
                  value={caption}
                  maxLength={500}
                  placeholder="Ini hasil projectnya"
                  onChange={(event) => setCaption(event.target.value)}
                />
              </div>

              <button
                type="button"
                className="wsw-btn wsw-btn-primary wsw-btn-block"
                onClick={handleInsertProject}
                disabled={!projectId}
              >
                Sisipkan link project
              </button>
            </>
          )}
        </div>
      ) : null}

      {view === 'ai' ? (
        <div className="wsw-add-body">
          <div className="wsw-inline-fields">
            <div className="wsw-field">
              <label className="wsw-label" htmlFor="wsw-ai-topic">
                Topik percakapan
              </label>
              <input
                id="wsw-ai-topic"
                type="text"
                className="wsw-input"
                value={topic}
                maxLength={200}
                placeholder="Contoh: Desain banner ads"
                onChange={(event) => setTopic(event.target.value)}
              />
            </div>
            <div className="wsw-field">
              <label className="wsw-label" htmlFor="wsw-ai-count">
                Jumlah pesan
              </label>
              <select
                id="wsw-ai-count"
                className="wsw-select"
                value={String(count)}
                onChange={(event) => setCount(Number(event.target.value))}
              >
                {AI_COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value} pesan
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="wsw-hint">
            Pesan hasil AI ditambahkan ke alur percakapan kontak ini. Nama dan kutipan yang masih
            kosong ikut terisi.
          </p>
          <button
            type="button"
            className="wsw-btn wsw-btn-primary wsw-btn-block"
            onClick={handleGenerate}
            disabled={!topic.trim() || busy}
          >
            {busy ? (
              <Loader2 size={16} className="wsw-spin" aria-hidden="true" />
            ) : (
              <Sparkles size={16} aria-hidden="true" />
            )}
            {busy ? 'Menyusun percakapan…' : 'Generate percakapan'}
          </button>
        </div>
      ) : null}
    </WorkspaceOverlay>
  );
}
