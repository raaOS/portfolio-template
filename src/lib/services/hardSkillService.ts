/**
 * Hard Skill Service — CRUD data keahlian teknis (hard skills).
 *
 * Instansiasi ContentService dengan fallback JSON. Mendukung upload
 * ikon skill ke R2 via storageCleanup.
 *
 * @module hardSkillService
 */
import { HardSkill, HardSkillsData } from '@/types/hardSkill';
import { ContentService } from '@/lib/services/contentService';
import { deleteStorageAsset, deleteStorageAssets } from '@/lib/services/storageCleanup';
import hardSkillsDataFallback from '@/data/hardSkills.json';

const service = new ContentService<HardSkillsData>(
  'hardSkills.json',
  hardSkillsDataFallback as unknown as HardSkillsData
);

const DEFAULT_ICON_URLS: Record<string, string> = {
  'hard-ps': 'https://cdn.simpleicons.org/adobephotoshop',
  'hard-ai': 'https://cdn.simpleicons.org/adobeillustrator',
  'hard-figma': 'https://cdn.simpleicons.org/figma',
  'hard-canva': 'https://cdn.simpleicons.org/canva',
};

function getDefaultIconUrl(skill: Pick<HardSkill, 'id' | 'name'>) {
  const normalizedName = skill.name.toLowerCase();
  if (DEFAULT_ICON_URLS[skill.id]) return DEFAULT_ICON_URLS[skill.id];
  if (normalizedName.includes('photoshop')) return DEFAULT_ICON_URLS['hard-ps'];
  if (normalizedName.includes('illustrator')) return DEFAULT_ICON_URLS['hard-ai'];
  if (normalizedName.includes('figma')) return DEFAULT_ICON_URLS['hard-figma'];
  if (normalizedName.includes('canva')) return DEFAULT_ICON_URLS['hard-canva'];
  return 'https://cdn.simpleicons.org/adobecreativecloud';
}

function normalizeHardSkill(
  skill: Partial<HardSkill> & { id: string; name: string },
  index: number
): HardSkill {
  const now = new Date().toISOString();
  return {
    id: skill.id,
    name: skill.name,
    iconUrl: skill.iconUrl !== undefined ? skill.iconUrl : getDefaultIconUrl(skill),
    level: skill.level || 'Intermediate',
    order: typeof skill.order === 'number' ? skill.order : index + 1,
    description: skill.description,
    description_id: skill.description_id,
    isActive: skill.isActive,
    details: skill.details,
    createdAt: skill.createdAt || now,
    updatedAt: skill.updatedAt || now,
  };
}

async function getHardSkills(
  noCache: boolean | string = false,
  throwOnError = false,
  siteId = 'default-site'
): Promise<HardSkillsData> {
  const actualNoCache = typeof noCache === 'boolean' ? noCache : false;
  const actualSiteId = typeof noCache === 'string' ? noCache : siteId;
  const data = await service.getData(actualNoCache, throwOnError, actualSiteId);

  // Ensure structure
  if (!data || !data.skills) {
    return { skills: [], lastUpdated: new Date().toISOString() };
  }

  return {
    ...data,
    skills: data.skills.map((skill, index) => normalizeHardSkill(skill, index)),
    lastUpdated: data.lastUpdated || new Date().toISOString(),
  };
}

async function saveHardSkills(skills: HardSkill[], message: string, siteId = 'default-site'): Promise<boolean> {
  let previousIcons: string[] = [];
  try {
    const current = await getHardSkills(true, true, siteId);
    previousIcons = (current.skills || [])
      .map((skill) => skill.iconUrl)
      .filter((url): url is string => Boolean(url));
  } catch {
    previousIcons = [];
  }

  const normalizedSkills = skills.map((skill, index) => normalizeHardSkill(skill, index));
  const data: HardSkillsData = {
    skills: normalizedSkills,
    lastUpdated: new Date().toISOString(),
  };
  const saved = await service.saveData(data, message, siteId);
  if (saved && previousIcons.length > 0) {
    const nextIconSet = new Set(normalizedSkills.map((skill) => skill.iconUrl).filter(Boolean));
    const orphanedIcons = previousIcons.filter((url) => !nextIconSet.has(url));
    if (orphanedIcons.length > 0) {
      deleteStorageAssets(orphanedIcons, 'HardSkillService', siteId).catch((e) =>
        console.warn('[HardSkillService] Failed to clean up orphaned icons:', e)
      );
    }
  }
  return saved;
}

async function createHardSkill(
  skillData: Omit<HardSkill, 'id' | 'createdAt' | 'updatedAt'>,
  siteId = 'default-site'
): Promise<HardSkill> {
  const currentData = await getHardSkills(true, true, siteId);
  const currentSkills = currentData.skills || [];
  const now = new Date().toISOString();
  const newSkill: HardSkill = {
    id: `hard-${Date.now()}`,
    ...skillData,
    createdAt: now,
    updatedAt: now,
  };

  const updatedSkills = [...currentSkills, newSkill];
  const success = await saveHardSkills(updatedSkills, `Add hard skill: ${newSkill.name}`, siteId);
  if (!success) {
    throw new Error('Failed to save new hard skill');
  }

  return newSkill;
}

async function updateHardSkill(id: string, updates: Partial<HardSkill>, siteId = 'default-site'): Promise<HardSkill | null> {
  const currentData = await getHardSkills(true, true, siteId);
  const currentSkills = currentData.skills || [];

  const index = currentSkills.findIndex((s) => s.id === id);
  if (index === -1) return null;

  const updatedSkill = {
    ...currentSkills[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  currentSkills[index] = updatedSkill;
  const success = await saveHardSkills(
    currentSkills,
    `Update hard skill: ${updatedSkill.name}`,
    siteId
  );
  if (!success) {
    throw new Error('Failed to save hard skill update');
  }

  return updatedSkill;
}

async function deleteHardSkill(id: string, siteId = 'default-site'): Promise<boolean> {
  const currentData = await getHardSkills(true, true, siteId);
  const currentSkills = currentData.skills || [];

  const skillToDelete = currentSkills.find((s) => s.id === id);
  if (!skillToDelete) return false;

  const filtered = currentSkills.filter((s) => s.id !== id);
  const success = await saveHardSkills(filtered, `Delete hard skill ID: ${id}`, siteId);
  if (!success) {
    throw new Error('Failed to delete hard skill');
  }

  if (skillToDelete.iconUrl) {
    await deleteStorageAsset(skillToDelete.iconUrl, 'HardSkillService', siteId);
  }
  return true;
}

export const hardSkillService = {
  getHardSkills,
  saveHardSkills,
  createHardSkill,
  updateHardSkill,
  deleteHardSkill,
};
