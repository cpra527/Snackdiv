import type { BadgeDefinition, BadgeProgressItem, EarnedBadge } from '../../src/types/profile';

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'badge-identity-complete',
    slug: 'identity-architect',
    name: 'Identity Architect',
    description: 'Complete your professional title, biography, and at least 3 skills.',
    rarity: 'Common',
    category: 'identity',
    iconName: 'UserCheck',
    targetCount: 1,
    criteriaLabel: 'Complete core profile & 3 skills',
  },
  {
    id: 'badge-first-project',
    slug: 'first-launch',
    name: 'First Ship',
    description: 'Publish your first public portfolio project on Tressle.',
    rarity: 'Common',
    category: 'portfolio',
    iconName: 'Rocket',
    targetCount: 1,
    criteriaLabel: 'Publish 1 public portfolio project',
  },
  {
    id: 'badge-studio-publisher',
    slug: 'studio-publisher',
    name: 'Studio Publisher',
    description: 'Customize and publish a bespoke layout using Profile Studio.',
    rarity: 'Uncommon',
    category: 'creator',
    iconName: 'Sparkles',
    targetCount: 1,
    criteriaLabel: 'Publish a custom Profile Studio version',
  },
  {
    id: 'badge-polyglot-builder',
    slug: 'polyglot-builder',
    name: 'Polyglot Builder',
    description: 'Document 5+ skills across your technical & creative stack.',
    rarity: 'Uncommon',
    category: 'identity',
    iconName: 'Layers',
    targetCount: 5,
    criteriaLabel: 'Add 5 skills to Professional Identity',
  },
  {
    id: 'badge-portfolio-curator',
    slug: 'portfolio-curator',
    name: 'Portfolio Curator',
    description: 'Showcase at least 3 public projects with repositories or live URLs.',
    rarity: 'Rare',
    category: 'portfolio',
    iconName: 'Briefcase',
    targetCount: 3,
    criteriaLabel: '3 public portfolio projects',
  },
  {
    id: 'badge-endorsed-craft',
    slug: 'endorsed-craft',
    name: 'Peer Endorsed',
    description: 'Receive 3 skill endorsements or approved testimonials from peers.',
    rarity: 'Rare',
    category: 'community',
    iconName: 'Award',
    targetCount: 3,
    criteriaLabel: 'Earn 3 endorsements or testimonials',
  },
  {
    id: 'badge-community-beacon',
    slug: 'community-beacon',
    name: 'Community Beacon',
    description: 'Build an audience of 5 followers and share public collections.',
    rarity: 'Epic',
    category: 'community',
    iconName: 'Users',
    targetCount: 5,
    criteriaLabel: 'Reach 5 followers on Tressle',
  },
  {
    id: 'badge-verified-luminary',
    slug: 'pendiv-luminary',
    name: 'Tressle Luminary',
    description: 'Verified creator with 100+ real profile views and multi-version studio mastery.',
    rarity: 'Legendary',
    category: 'milestone',
    iconName: 'Crown',
    targetCount: 100,
    criteriaLabel: '100+ recorded profile views & verified identity',
  },
];

export interface AchievementEvaluationMetrics {
  hasCompleteIdentity: boolean;
  skillsCount: number;
  publicProjectsCount: number;
  publishedStudioVersions: number;
  endorsementsAndTestimonials: number;
  followersCount: number;
  profileViews: number;
  verified: boolean;
}

export function evaluateAchievementProgress(
  metrics: AchievementEvaluationMetrics,
  existingEarned: EarnedBadge[],
  nowIso: string
): { earned: EarnedBadge[]; progress: BadgeProgressItem[]; newlyUnlocked: BadgeDefinition[] } {
  const earnedMap = new Map<string, EarnedBadge>();
  for (const item of existingEarned) {
    earnedMap.set(item.badgeId, item);
  }

  const newlyUnlocked: BadgeDefinition[] = [];

  const getCountForBadge = (def: BadgeDefinition): number => {
    switch (def.id) {
      case 'badge-identity-complete':
        return metrics.hasCompleteIdentity ? 1 : 0;
      case 'badge-first-project':
        return Math.min(def.targetCount, metrics.publicProjectsCount);
      case 'badge-studio-publisher':
        return Math.min(def.targetCount, metrics.publishedStudioVersions);
      case 'badge-polyglot-builder':
        return Math.min(def.targetCount, metrics.skillsCount);
      case 'badge-portfolio-curator':
        return Math.min(def.targetCount, metrics.publicProjectsCount);
      case 'badge-endorsed-craft':
        return Math.min(def.targetCount, metrics.endorsementsAndTestimonials);
      case 'badge-community-beacon':
        return Math.min(def.targetCount, metrics.followersCount);
      case 'badge-verified-luminary':
        return metrics.verified ? Math.min(def.targetCount, metrics.profileViews) : 0;
      default:
        return 0;
    }
  };

  const progress: BadgeProgressItem[] = BADGE_CATALOG.map((definition) => {
    const currentCount = getCountForBadge(definition);
    const qualified = currentCount >= definition.targetCount;
    let earnedRecord = earnedMap.get(definition.id);

    if (qualified && !earnedRecord) {
      earnedRecord = {
        badgeId: definition.id,
        unlockedAt: nowIso,
        featured: existingEarned.filter((e) => e.featured).length < 3,
      };
      earnedMap.set(definition.id, earnedRecord);
      newlyUnlocked.push(definition);
    }

    const percent = Math.min(
      100,
      Math.round((currentCount / Math.max(1, definition.targetCount)) * 100)
    );

    return {
      definition,
      unlocked: Boolean(earnedRecord),
      unlockedAt: earnedRecord?.unlockedAt ?? null,
      featured: Boolean(earnedRecord?.featured),
      currentCount,
      percent,
    };
  });

  return {
    earned: Array.from(earnedMap.values()),
    progress,
    newlyUnlocked,
  };
}
