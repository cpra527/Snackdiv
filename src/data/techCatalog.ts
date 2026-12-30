import type {
  AvailabilityMode,
  DisplayNameFontId,
  ExperienceLevel,
  ExternalPlatform,
  PermissionScope,
  PortfolioStatus,
  PortfolioVisibility,
  ProfileStatusType,
  SkillCategory,
  SkillProficiency,
} from '../types/profile';

export interface DisplayNameFontOption {
  id: DisplayNameFontId;
  label: string;
  fontFamily: string;
  category: string;
}

export const DISPLAY_NAME_FONTS: DisplayNameFontOption[] = [
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    fontFamily: '"Space Grotesk", "Inter", system-ui, sans-serif',
    category: 'Geometric Sans',
  },
  {
    id: 'inter',
    label: 'Inter',
    fontFamily: '"Inter", system-ui, sans-serif',
    category: 'Neo-Grotesque',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    fontFamily: '"DM Sans", "Inter", system-ui, sans-serif',
    category: 'Clean Sans',
  },
  {
    id: 'ibm-plex-sans',
    label: 'IBM Plex Sans',
    fontFamily: '"IBM Plex Sans", "Inter", system-ui, sans-serif',
    category: 'Technical Sans',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    fontFamily: '"Manrope", "Inter", system-ui, sans-serif',
    category: 'Modern Sans',
  },
  {
    id: 'sora',
    label: 'Sora',
    fontFamily: '"Sora", "Inter", system-ui, sans-serif',
    category: 'Display Sans',
  },
  {
    id: 'instrument-serif',
    label: 'Instrument Serif',
    fontFamily: '"Instrument Serif", Georgia, serif',
    category: 'Editorial Serif',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    fontFamily: '"JetBrains Mono", ui-monospace, monospace',
    category: 'Monospace',
  },
];

export const VALID_DISPLAY_NAME_FONT_IDS = new Set<string>(DISPLAY_NAME_FONTS.map((f) => f.id));

export function getDisplayNameFontFamily(fontId?: string | null): string {
  const match = DISPLAY_NAME_FONTS.find((f) => f.id === fontId);
  return match ? match.fontFamily : DISPLAY_NAME_FONTS[0].fontFamily;
}

export interface CatalogOption {
  value: string;
  label: string;
  category?: string;
  iconKey?: string;
  description?: string;
}

export const SPECIALIZATIONS_CATALOG: CatalogOption[] = [
  // Design
  { value: 'UI Design', label: 'UI Design', category: 'Design' },
  { value: 'UX Design', label: 'UX Design', category: 'Design' },
  { value: 'Product Design', label: 'Product Design', category: 'Design' },
  { value: 'Design Systems', label: 'Design Systems', category: 'Design' },
  { value: 'Interaction Design', label: 'Interaction Design', category: 'Design' },
  { value: 'Visual Identity', label: 'Visual Identity', category: 'Design' },
  { value: 'Typography', label: 'Typography', category: 'Design' },
  { value: 'Motion Design', label: 'Motion Design', category: 'Design' },
  { value: 'Prototyping', label: 'Prototyping', category: 'Design' },
  { value: '3D & Spatial Design', label: '3D & Spatial Design', category: 'Design' },
  // Engineering
  { value: 'Frontend Engineering', label: 'Frontend Engineering', category: 'Engineering' },
  { value: 'Backend Engineering', label: 'Backend Engineering', category: 'Engineering' },
  { value: 'Full-Stack Engineering', label: 'Full-Stack Engineering', category: 'Engineering' },
  { value: 'Design Engineering', label: 'Design Engineering', category: 'Engineering' },
  { value: 'Mobile Development', label: 'Mobile Development', category: 'Engineering' },
  { value: 'Systems Programming', label: 'Systems Programming', category: 'Engineering' },
  { value: 'API Design', label: 'API Design', category: 'Engineering' },
  { value: 'Accessibility (a11y)', label: 'Accessibility (a11y)', category: 'Engineering' },
  { value: 'Performance Engineering', label: 'Performance Engineering', category: 'Engineering' },
  { value: 'Developer Experience (DX)', label: 'Developer Experience (DX)', category: 'Engineering' },
  { value: 'Open Source', label: 'Open Source', category: 'Engineering' },
  // Cloud & Infrastructure
  { value: 'Cloud Architecture', label: 'Cloud Architecture', category: 'Cloud & DevOps' },
  { value: 'DevOps & CI/CD', label: 'DevOps & CI/CD', category: 'Cloud & DevOps' },
  { value: 'Site Reliability (SRE)', label: 'Site Reliability (SRE)', category: 'Cloud & DevOps' },
  { value: 'Security Engineering', label: 'Security Engineering', category: 'Cloud & DevOps' },
  { value: 'Database Engineering', label: 'Database Engineering', category: 'Cloud & DevOps' },
  { value: 'Distributed Systems', label: 'Distributed Systems', category: 'Cloud & DevOps' },
  // AI, Data & Emerging
  { value: 'AI & Machine Learning', label: 'AI & Machine Learning', category: 'Data & AI' },
  { value: 'LLM Applications', label: 'LLM Applications', category: 'Data & AI' },
  { value: 'Data Engineering', label: 'Data Engineering', category: 'Data & AI' },
  { value: 'Data Visualization', label: 'Data Visualization', category: 'Data & AI' },
  { value: 'Computer Graphics', label: 'Computer Graphics', category: 'Creative Tech' },
  { value: 'WebGL & Shaders', label: 'WebGL & Shaders', category: 'Creative Tech' },
  { value: 'Creative Coding', label: 'Creative Coding', category: 'Creative Tech' },
  { value: 'Game Development', label: 'Game Development', category: 'Creative Tech' },
  { value: 'Embedded & IoT', label: 'Embedded & IoT', category: 'Creative Tech' },
  { value: 'Web3 & Smart Contracts', label: 'Web3 & Smart Contracts', category: 'Emerging' },
  // Product & Leadership
  { value: 'Technical Architecture', label: 'Technical Architecture', category: 'Product & Strategy' },
  { value: 'Product Management', label: 'Product Management', category: 'Product & Strategy' },
  { value: 'Technical Writing', label: 'Technical Writing', category: 'Product & Strategy' },
  { value: 'Developer Advocacy', label: 'Developer Advocacy', category: 'Product & Strategy' },
  { value: 'Engineering Leadership', label: 'Engineering Leadership', category: 'Product & Strategy' },
];

export const PROGRAMMING_LANGUAGES_CATALOG: CatalogOption[] = [
  { value: 'HTML', label: 'HTML', category: 'Web', iconKey: 'html' },
  { value: 'CSS', label: 'CSS', category: 'Web', iconKey: 'css' },
  { value: 'JavaScript', label: 'JavaScript', category: 'Web', iconKey: 'javascript' },
  { value: 'TypeScript', label: 'TypeScript', category: 'Web', iconKey: 'typescript' },
  { value: 'Python', label: 'Python', category: 'General Purpose', iconKey: 'python' },
  { value: 'Java', label: 'Java', category: 'General Purpose', iconKey: 'java' },
  { value: 'C', label: 'C', category: 'Systems', iconKey: 'c' },
  { value: 'C++', label: 'C++', category: 'Systems', iconKey: 'cpp' },
  { value: 'C#', label: 'C#', category: 'General Purpose', iconKey: 'csharp' },
  { value: 'PHP', label: 'PHP', category: 'Web', iconKey: 'php' },
  { value: 'Go', label: 'Go', category: 'Systems', iconKey: 'go' },
  { value: 'Rust', label: 'Rust', category: 'Systems', iconKey: 'rust' },
  { value: 'Ruby', label: 'Ruby', category: 'General Purpose', iconKey: 'ruby' },
  { value: 'Swift', label: 'Swift', category: 'Mobile', iconKey: 'swift' },
  { value: 'Kotlin', label: 'Kotlin', category: 'Mobile', iconKey: 'kotlin' },
  { value: 'Dart', label: 'Dart', category: 'Mobile', iconKey: 'dart' },
  { value: 'SQL', label: 'SQL', category: 'Data & Query', iconKey: 'sql' },
  { value: 'GraphQL', label: 'GraphQL', category: 'Data & Query', iconKey: 'graphql' },
  { value: 'R', label: 'R', category: 'Data & Science', iconKey: 'r' },
  { value: 'MATLAB', label: 'MATLAB', category: 'Data & Science', iconKey: 'matlab' },
  { value: 'Julia', label: 'Julia', category: 'Data & Science', iconKey: 'julia' },
  { value: 'Solidity', label: 'Solidity', category: 'Smart Contracts', iconKey: 'solidity' },
  { value: 'Bash', label: 'Bash / Shell', category: 'Scripting', iconKey: 'bash' },
  { value: 'Scala', label: 'Scala', category: 'Functional & JVM', iconKey: 'scala' },
  { value: 'Elixir', label: 'Elixir', category: 'Functional', iconKey: 'elixir' },
  { value: 'Erlang', label: 'Erlang', category: 'Functional', iconKey: 'erlang' },
  { value: 'Haskell', label: 'Haskell', category: 'Functional', iconKey: 'haskell' },
  { value: 'Clojure', label: 'Clojure', category: 'Functional', iconKey: 'clojure' },
  { value: 'OCaml', label: 'OCaml', category: 'Functional', iconKey: 'ocaml' },
  { value: 'F#', label: 'F#', category: 'Functional', iconKey: 'fsharp' },
  { value: 'Lua', label: 'Lua', category: 'Scripting', iconKey: 'lua' },
  { value: 'Perl', label: 'Perl', category: 'Scripting', iconKey: 'perl' },
  { value: 'Zig', label: 'Zig', category: 'Systems', iconKey: 'zig' },
  { value: 'WebAssembly', label: 'WebAssembly', category: 'Systems', iconKey: 'wasm' },
  { value: 'Sass', label: 'Sass / SCSS', category: 'Web', iconKey: 'sass' },
  { value: 'Markdown', label: 'Markdown', category: 'Markup', iconKey: 'markdown' },
  { value: 'YAML', label: 'YAML', category: 'Config', iconKey: 'yaml' },
];

export const FRAMEWORKS_TECH_CATALOG: CatalogOption[] = [
  // Frontend
  { value: 'React', label: 'React', category: 'Frontend', iconKey: 'react' },
  { value: 'Next.js', label: 'Next.js', category: 'Frontend', iconKey: 'nextjs' },
  { value: 'Vue', label: 'Vue', category: 'Frontend', iconKey: 'vue' },
  { value: 'Nuxt', label: 'Nuxt', category: 'Frontend', iconKey: 'nuxt' },
  { value: 'Angular', label: 'Angular', category: 'Frontend', iconKey: 'angular' },
  { value: 'Svelte', label: 'Svelte', category: 'Frontend', iconKey: 'svelte' },
  { value: 'Astro', label: 'Astro', category: 'Frontend', iconKey: 'astro' },
  { value: 'Remix', label: 'Remix', category: 'Frontend', iconKey: 'remix' },
  { value: 'Tailwind CSS', label: 'Tailwind CSS', category: 'Frontend', iconKey: 'tailwind' },
  { value: 'Bootstrap', label: 'Bootstrap', category: 'Frontend', iconKey: 'bootstrap' },
  { value: 'Vite', label: 'Vite', category: 'Frontend', iconKey: 'vite' },
  { value: 'shadcn/ui', label: 'shadcn/ui', category: 'Frontend', iconKey: 'shadcn' },
  { value: 'Radix UI', label: 'Radix UI', category: 'Frontend', iconKey: 'radix' },
  { value: 'Framer Motion', label: 'Framer', category: 'Frontend', iconKey: 'framer' },
  { value: 'Three.js', label: 'Three.js', category: 'Frontend', iconKey: 'threejs' },
  { value: 'WebGL', label: 'WebGL', category: 'Frontend', iconKey: 'webgl' },
  { value: 'Storybook', label: 'Storybook', category: 'Frontend', iconKey: 'storybook' },
  // Backend & Runtime
  { value: 'Node.js', label: 'Node.js', category: 'Backend', iconKey: 'nodejs' },
  { value: 'Express', label: 'Express', category: 'Backend', iconKey: 'express' },
  { value: 'NestJS', label: 'NestJS', category: 'Backend', iconKey: 'nestjs' },
  { value: 'Bun', label: 'Bun', category: 'Backend', iconKey: 'bun' },
  { value: 'Deno', label: 'Deno', category: 'Backend', iconKey: 'deno' },
  { value: 'Django', label: 'Django', category: 'Backend', iconKey: 'django' },
  { value: 'Flask', label: 'Flask', category: 'Backend', iconKey: 'flask' },
  { value: 'FastAPI', label: 'FastAPI', category: 'Backend', iconKey: 'fastapi' },
  { value: 'Laravel', label: 'Laravel', category: 'Backend', iconKey: 'laravel' },
  { value: 'Spring Boot', label: 'Spring Boot', category: 'Backend', iconKey: 'springboot' },
  { value: 'Ruby on Rails', label: 'Ruby on Rails', category: 'Backend', iconKey: 'rails' },
  { value: '.NET', label: '.NET', category: 'Backend', iconKey: 'dotnet' },
  // Mobile & Desktop
  { value: 'React Native', label: 'React Native', category: 'Mobile & Desktop', iconKey: 'react' },
  { value: 'Flutter', label: 'Flutter', category: 'Mobile & Desktop', iconKey: 'flutter' },
  { value: 'Electron', label: 'Electron', category: 'Mobile & Desktop', iconKey: 'electron' },
  { value: 'Tauri', label: 'Tauri', category: 'Mobile & Desktop', iconKey: 'tauri' },
  // Databases & ORMs
  { value: 'PostgreSQL', label: 'PostgreSQL', category: 'Databases', iconKey: 'postgresql' },
  { value: 'MySQL', label: 'MySQL', category: 'Databases', iconKey: 'mysql' },
  { value: 'MongoDB', label: 'MongoDB', category: 'Databases', iconKey: 'mongodb' },
  { value: 'Redis', label: 'Redis', category: 'Databases', iconKey: 'redis' },
  { value: 'SQLite', label: 'SQLite', category: 'Databases', iconKey: 'sqlite' },
  { value: 'Prisma', label: 'Prisma', category: 'Databases', iconKey: 'prisma' },
  { value: 'Drizzle', label: 'Drizzle', category: 'Databases', iconKey: 'drizzle' },
  // Cloud & DevOps
  { value: 'Docker', label: 'Docker', category: 'Cloud & DevOps', iconKey: 'docker' },
  { value: 'Kubernetes', label: 'Kubernetes', category: 'Cloud & DevOps', iconKey: 'kubernetes' },
  { value: 'Terraform', label: 'Terraform', category: 'Cloud & DevOps', iconKey: 'terraform' },
  { value: 'GitHub Actions', label: 'GitHub Actions', category: 'Cloud & DevOps', iconKey: 'githubactions' },
  { value: 'Firebase', label: 'Firebase', category: 'Cloud & DevOps', iconKey: 'firebase' },
  { value: 'Supabase', label: 'Supabase', category: 'Cloud & DevOps', iconKey: 'supabase' },
  { value: 'AWS', label: 'AWS', category: 'Cloud & DevOps', iconKey: 'aws' },
  { value: 'Azure', label: 'Azure', category: 'Cloud & DevOps', iconKey: 'azure' },
  { value: 'Google Cloud', label: 'Google Cloud', category: 'Cloud & DevOps', iconKey: 'gcp' },
  { value: 'Vercel', label: 'Vercel', category: 'Cloud & DevOps', iconKey: 'vercel' },
  { value: 'Cloudflare', label: 'Cloudflare', category: 'Cloud & DevOps', iconKey: 'cloudflare' },
  { value: 'Nginx', label: 'Nginx', category: 'Cloud & DevOps', iconKey: 'nginx' },
  { value: 'Linux', label: 'Linux', category: 'Cloud & DevOps', iconKey: 'linux' },
  { value: 'Git', label: 'Git', category: 'Cloud & DevOps', iconKey: 'git' },
  // AI, Testing & Design
  { value: 'PyTorch', label: 'PyTorch', category: 'AI & Data', iconKey: 'pytorch' },
  { value: 'TensorFlow', label: 'TensorFlow', category: 'AI & Data', iconKey: 'tensorflow' },
  { value: 'Pandas', label: 'Pandas', category: 'AI & Data', iconKey: 'pandas' },
  { value: 'NumPy', label: 'NumPy', category: 'AI & Data', iconKey: 'numpy' },
  { value: 'Jest', label: 'Jest', category: 'Testing', iconKey: 'jest' },
  { value: 'Cypress', label: 'Cypress', category: 'Testing', iconKey: 'cypress' },
  { value: 'Figma', label: 'Figma', category: 'Design & 3D', iconKey: 'figma' },
  { value: 'Unity', label: 'Unity', category: 'Design & 3D', iconKey: 'unity' },
  { value: 'Unreal Engine', label: 'Unreal Engine', category: 'Design & 3D', iconKey: 'unreal' },
  { value: 'Blender', label: 'Blender', category: 'Design & 3D', iconKey: 'blender' },
];

export const PROJECT_CATEGORIES_CATALOG: CatalogOption[] = [
  { value: 'Web Application', label: 'Web Application', category: 'Software' },
  { value: 'Mobile App', label: 'Mobile App', category: 'Software' },
  { value: 'Desktop App', label: 'Desktop App', category: 'Software' },
  { value: 'SaaS Product', label: 'SaaS Product', category: 'Software' },
  { value: 'Developer Tool', label: 'Developer Tool', category: 'Software' },
  { value: 'CLI Tool', label: 'CLI Tool', category: 'Software' },
  { value: 'API / Backend Service', label: 'API / Backend Service', category: 'Software' },
  { value: 'Open Source Library', label: 'Open Source Library', category: 'Software' },
  { value: 'Browser Extension', label: 'Browser Extension', category: 'Software' },
  { value: 'Plugin / Package', label: 'Plugin / Package', category: 'Software' },
  { value: 'Design System', label: 'Design System', category: 'Design' },
  { value: 'UI Kit / Components', label: 'UI Kit / Components', category: 'Design' },
  { value: 'Template / Starter', label: 'Template / Starter', category: 'Design' },
  { value: 'Brand Identity', label: 'Brand Identity', category: 'Design' },
  { value: 'Interactive Prototype', label: 'Interactive Prototype', category: 'Design' },
  { value: '3D / Shader Experiment', label: '3D / Shader Experiment', category: 'Creative Tech' },
  { value: 'Game / Interactive Media', label: 'Game / Interactive Media', category: 'Creative Tech' },
  { value: 'AI / ML Project', label: 'AI / ML Project', category: 'Data & AI' },
  { value: 'Data Visualization', label: 'Data Visualization', category: 'Data & AI' },
  { value: 'Research / Case Study', label: 'Research / Case Study', category: 'Editorial' },
  { value: 'Other', label: 'Other', category: 'General' },
];

export const PROJECT_STATUS_OPTIONS: Array<{ value: PortfolioStatus; label: string }> = [
  { value: 'Released', label: 'Released' },
  { value: 'In Development', label: 'In Development' },
  { value: 'Beta', label: 'Beta' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Maintained', label: 'Maintained' },
  { value: 'Archived', label: 'Archived' },
  { value: 'On Hold', label: 'On Hold' },
];

export const PORTFOLIO_VISIBILITY_OPTIONS: Array<{ value: PortfolioVisibility; label: string }> = [
  { value: 'public', label: 'Public' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'private', label: 'Private' },
];

export const PROFILE_STATUS_OPTIONS: Array<{ value: ProfileStatusType; label: string }> = [
  { value: 'unset', label: 'Not specified' },
  { value: 'available', label: 'Available for projects' },
  { value: 'building', label: 'Currently building' },
  { value: 'open-to-collab', label: 'Open to collaboration' },
  { value: 'busy', label: 'Focused on delivery' },
  { value: 'offline', label: 'Away' },
];

export const EXPERIENCE_LEVEL_OPTIONS: Array<{ value: ExperienceLevel; label: string }> = [
  { value: '', label: 'Not specified' },
  { value: 'Junior', label: 'Junior' },
  { value: 'Mid-Level', label: 'Mid-Level' },
  { value: 'Senior', label: 'Senior' },
  { value: 'Staff', label: 'Staff' },
  { value: 'Principal', label: 'Principal' },
  { value: 'Founder', label: 'Founder' },
];

export const AVAILABILITY_MODE_OPTIONS: Array<{ value: AvailabilityMode; label: string }> = [
  { value: 'open', label: 'Open to Collaborations' },
  { value: 'selective', label: 'Selective Availability' },
  { value: 'booked', label: 'Currently Booked' },
  { value: 'not-looking', label: 'Not Looking' },
];

export const SKILL_CATEGORY_OPTIONS: Array<{ value: SkillCategory; label: string }> = [
  { value: 'technical', label: 'Technical' },
  { value: 'creative', label: 'Creative' },
  { value: 'architecture', label: 'Architecture' },
  { value: 'tooling', label: 'Tooling' },
];

export const SKILL_PROFICIENCY_OPTIONS: Array<{ value: SkillProficiency; label: string }> = [
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Advanced', label: 'Advanced' },
  { value: 'Expert', label: 'Expert' },
];

export const SOCIAL_PLATFORM_OPTIONS: Array<{ value: ExternalPlatform; label: string }> = [
  { value: 'github', label: 'GitHub' },
  { value: 'gitlab', label: 'GitLab' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'x', label: 'X (Twitter)' },
  { value: 'figma', label: 'Figma' },
  { value: 'dribbble', label: 'Dribbble' },
  { value: 'behance', label: 'Behance' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'website', label: 'Website' },
  { value: 'custom', label: 'Custom Link' },
];

export const PERMISSION_SCOPE_OPTIONS: Array<{ value: PermissionScope; label: string }> = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'Followers' },
  { value: 'none', label: 'No one' },
];

export const LANGUAGE_ICON_MAP = new Map<string, string>(
  [...PROGRAMMING_LANGUAGES_CATALOG, ...FRAMEWORKS_TECH_CATALOG]
    .filter((i) => Boolean(i.iconKey))
    .map((i) => [i.value.toLowerCase(), i.iconKey!])
);

export function getTechIconKey(labelOrValue: string): string | undefined {
  const key = labelOrValue.trim().toLowerCase();
  if (LANGUAGE_ICON_MAP.has(key)) return LANGUAGE_ICON_MAP.get(key);
  if (key === 'bash / shell' || key === 'shell') return 'bash';
  if (key === 'sass / scss' || key === 'scss') return 'sass';
  if (key === 'next' || key === 'nextjs') return 'nextjs';
  if (key === 'node' || key === 'nodejs') return 'nodejs';
  if (key === 'tailwind') return 'tailwind';
  if (key === 'postgres') return 'postgresql';
  if (key === 'k8s') return 'kubernetes';
  if (key === 'framer') return 'framer';
  return undefined;
}
