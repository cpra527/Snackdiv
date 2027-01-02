import {
  siAngular,
  siAstro,
  siBlender,
  siBootstrap,
  siBun,
  siC,
  siClojure,
  siCloudflare,
  siCplusplus,
  siCss,
  siCypress,
  siDart,
  siDeno,
  siDjango,
  siDocker,
  siDotnet,
  siDrizzle,
  siElectron,
  siElixir,
  siErlang,
  siExpress,
  siFastapi,
  siFigma,
  siFirebase,
  siFlask,
  siFlutter,
  siFramer,
  siFsharp,
  siGit,
  siGithubactions,
  siGnubash,
  siGo,
  siGooglecloud,
  siGraphql,
  siHaskell,
  siHtml5,
  siJavascript,
  siJest,
  siJulia,
  siKotlin,
  siKubernetes,
  siLaravel,
  siLinux,
  siLua,
  siMarkdown,
  siMongodb,
  siMysql,
  siNestjs,
  siNextdotjs,
  siNginx,
  siNodedotjs,
  siNumpy,
  siOcaml,
  siOpenjdk,
  siPandas,
  siPerl,
  siPhp,
  siPostgresql,
  siPrisma,
  siPython,
  siPytorch,
  siR,
  siRadixui,
  siReact,
  siRedis,
  siRemix,
  siRuby,
  siRubyonrails,
  siRust,
  siSass,
  siScala,
  siShadcnui,
  siSharp,
  siSolidity,
  siSpringboot,
  siSqlite,
  siStorybook,
  siSupabase,
  siSvelte,
  siSwift,
  siTailwindcss,
  siTauri,
  siTensorflow,
  siTerraform,
  siThreedotjs,
  siTypescript,
  siUnity,
  siUnrealengine,
  siVercel,
  siVite,
  siVuedotjs,
  siWebassembly,
  siWebgl,
  siYaml,
  siZig,
  type SimpleIcon,
} from 'simple-icons';

const SIMPLE_ICON_MAP: Record<string, SimpleIcon> = {
  html: siHtml5,
  css: siCss,
  javascript: siJavascript,
  typescript: siTypescript,
  python: siPython,
  java: siOpenjdk,
  c: siC,
  cpp: siCplusplus,
  csharp: siSharp,
  dotnet: siDotnet,
  php: siPhp,
  go: siGo,
  rust: siRust,
  ruby: siRuby,
  swift: siSwift,
  kotlin: siKotlin,
  dart: siDart,
  sql: siPostgresql,
  graphql: siGraphql,
  r: siR,
  julia: siJulia,
  solidity: siSolidity,
  bash: siGnubash,
  scala: siScala,
  elixir: siElixir,
  erlang: siErlang,
  haskell: siHaskell,
  clojure: siClojure,
  ocaml: siOcaml,
  fsharp: siFsharp,
  lua: siLua,
  perl: siPerl,
  zig: siZig,
  wasm: siWebassembly,
  sass: siSass,
  markdown: siMarkdown,
  yaml: siYaml,
  react: siReact,
  nextjs: siNextdotjs,
  vue: siVuedotjs,
  angular: siAngular,
  svelte: siSvelte,
  astro: siAstro,
  remix: siRemix,
  tailwind: siTailwindcss,
  bootstrap: siBootstrap,
  vite: siVite,
  shadcn: siShadcnui,
  radix: siRadixui,
  framer: siFramer,
  threejs: siThreedotjs,
  webgl: siWebgl,
  storybook: siStorybook,
  nodejs: siNodedotjs,
  express: siExpress,
  nestjs: siNestjs,
  bun: siBun,
  deno: siDeno,
  django: siDjango,
  flask: siFlask,
  fastapi: siFastapi,
  laravel: siLaravel,
  springboot: siSpringboot,
  rails: siRubyonrails,
  flutter: siFlutter,
  electron: siElectron,
  tauri: siTauri,
  postgresql: siPostgresql,
  mysql: siMysql,
  mongodb: siMongodb,
  redis: siRedis,
  sqlite: siSqlite,
  prisma: siPrisma,
  drizzle: siDrizzle,
  docker: siDocker,
  kubernetes: siKubernetes,
  terraform: siTerraform,
  githubactions: siGithubactions,
  firebase: siFirebase,
  supabase: siSupabase,
  gcp: siGooglecloud,
  vercel: siVercel,
  cloudflare: siCloudflare,
  nginx: siNginx,
  linux: siLinux,
  git: siGit,
  pytorch: siPytorch,
  tensorflow: siTensorflow,
  pandas: siPandas,
  numpy: siNumpy,
  jest: siJest,
  cypress: siCypress,
  figma: siFigma,
  unity: siUnity,
  unreal: siUnrealengine,
  blender: siBlender,
};

const MONOGRAM_BADGES: Record<string, { label: string; color: string }> = {
  nuxt: { label: 'N', color: '#79D900' },
  aws: { label: 'AW', color: '#FF8A00' },
  azure: { label: 'Az', color: '#245BFF' },
  matlab: { label: 'M', color: '#FF8A00' },
};

interface TechIconProps {
  iconKey?: string;
  className?: string;
  colored?: boolean;
}

export function TechIcon({ iconKey, className = 'h-4 w-4', colored = true }: TechIconProps) {
  if (!iconKey) return null;

  const icon = SIMPLE_ICON_MAP[iconKey];
  if (icon) {
    const rawHex = `#${icon.hex}`;
    const isTooDark = ['000000', '181717', '111111', '010101', '222222', '0b0c0e', '121011', '1c1c1c'].includes(
      icon.hex.toLowerCase()
    );
    const fill = colored ? (isTooDark ? '#FFFFFF' : rawHex) : 'currentColor';
    return (
      <svg
        role="img"
        viewBox="0 0 24 24"
        fill={fill}
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <path d={icon.path} />
      </svg>
    );
  }

  const mono = MONOGRAM_BADGES[iconKey];
  if (mono) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-[3px] border border-white/15 bg-white/[0.05] font-mono text-[8.5px] font-bold leading-none ${className}`}
        style={{ color: colored ? mono.color : 'currentColor' }}
      >
        {mono.label}
      </span>
    );
  }

  return null;
}
