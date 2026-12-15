// Panel "About Me" di `CanvasLeftDrawer`.
// JSX dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

import { Briefcase, Cpu, Lightbulb, Sparkles } from 'lucide-react';
import type { Locale } from '@/contexts/LanguageContext';
import { FlowchartProcess } from '@/components/ui/FlowchartProcess';
import { localizeText, localizeWorkflowSteps } from '@/lib/i18n/contentLocalization';
import type { AboutData, SoftSkillItem } from '@/types/about';
import type { HardSkill } from '@/types/hardSkill';
import type { WorkExperience } from '@/types/experience';

interface CanvasAboutPanelProps {
  locale: Locale;
  profileName: string;
  profileRole: string;
  profileBio: string;
  avatarUrl?: string;
  isAvailable: boolean;
  availabilityText: string;
  hardSkills?: HardSkill[];
  visibleSoftSkills: SoftSkillItem[];
  experiences?: WorkExperience[];
  philosophy?: AboutData['designPhilosophy'];
  philosophySteps: ReturnType<typeof localizeWorkflowSteps>;
}

export function CanvasAboutPanel({
  locale,
  profileName,
  profileRole,
  profileBio,
  avatarUrl,
  isAvailable,
  availabilityText,
  hardSkills,
  visibleSoftSkills,
  experiences,
  philosophy,
  philosophySteps,
}: CanvasAboutPanelProps) {
  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60">
        {avatarUrl ? (
          <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 shrink-0">
            <img
              src={avatarUrl}
              alt={profileName}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center text-2xl font-bold shrink-0">
            {profileName.charAt(0) || 'P'}
          </div>
        )}

        <div className="flex-1 text-center sm:text-left space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-[10px] text-neutral-700 dark:text-neutral-300 mb-1">
            <span className={`h-1.5 w-1.5 rounded-full ${isAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span className="font-mono font-medium">{availabilityText}</span>
          </div>
          <h2 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight">{profileName}</h2>
          <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{profileRole}</p>
        </div>
      </div>

      {/* Bio */}
      {profileBio && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500 font-semibold">
            {locale === 'en' ? 'About Me' : 'Tentang Saya'}
          </h3>
          <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line bg-white dark:bg-neutral-900/60 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800">
            {profileBio}
          </p>
        </div>
      )}

      {/* Hard Skills Matrix */}
      {hardSkills && hardSkills.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
              {locale === 'en' ? 'Skills & Technology' : 'Keahlian & Teknologi'} ({hardSkills.length})
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {hardSkills.map((skill) => (
              <div
                key={skill.id}
                className="flex items-center gap-2 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60"
              >
                {skill.iconUrl ? (
                  <img
                    src={skill.iconUrl}
                    alt={skill.name}
                    className="w-5 h-5 object-contain rounded shrink-0"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-5 h-5 rounded bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-[9px] font-bold text-neutral-800 dark:text-neutral-200 shrink-0">
                    {skill.name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-neutral-900 dark:text-white text-xs font-medium block truncate">
                    {skill.name}
                  </span>
                  {skill.level && (
                    <span className="text-[9px] font-mono text-neutral-500 dark:text-neutral-400 block">
                      {skill.level}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Soft Skills (Interpersonal) — parity panel Skillset macOS */}
      {visibleSoftSkills.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
              {locale === 'en' ? 'Interpersonal Skills' : 'Keahlian Interpersonal'} (
              {visibleSoftSkills.length})
            </h3>
          </div>
          <div className="space-y-2">
            {visibleSoftSkills.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60 space-y-1"
              >
                <span className="text-neutral-900 dark:text-white text-xs font-bold block">
                  {localizeText(item.text, locale)}
                </span>
                {item.description && (
                  <p className="text-neutral-600 dark:text-neutral-400 text-xs leading-relaxed whitespace-pre-line">
                    {localizeText(item.description, locale)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Career Experience */}
      {experiences && experiences.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
              {locale === 'en' ? 'Work Experience' : 'Pengalaman Kerja'} ({experiences.length})
            </h3>
          </div>
          <div className="space-y-3 pl-2">
            {experiences.map((exp, idx) => (
              <div
                key={exp.id || idx}
                className="relative pl-4 border-l-2 border-neutral-200 dark:border-neutral-700 space-y-1"
              >
                <span className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-neutral-900 dark:bg-white ring-4 ring-white dark:ring-neutral-900" />
                <div className="flex items-center justify-between">
                  <span className="text-neutral-900 dark:text-white text-xs font-bold">{exp.position}</span>
                  <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                    {exp.year}
                  </span>
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 text-xs font-medium">{exp.company}</p>
                {exp.description && exp.description.length > 0 && (
                  <p className="text-neutral-500 dark:text-neutral-400 text-xs leading-relaxed">
                    {Array.isArray(exp.description) ? exp.description.join(' ') : exp.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Design Philosophy (flowchart workflow) — parity tab Philosophy macOS */}
      {philosophySteps.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
              {localizeText(philosophy?.heading || 'Design Philosophy', locale)}
            </h3>
          </div>
          {philosophy?.subheading && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {localizeText(philosophy.subheading, locale)}
            </p>
          )}
          <FlowchartProcess workflowSteps={philosophySteps} />
        </div>
      )}
    </div>
  );
}
