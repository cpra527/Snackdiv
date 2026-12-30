import { useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  Link2,
  Mail,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import type { ResourceItem } from '../../types/library';
import type {
  ActivityCategory,
  AvailabilityMode,
  EducationEntry,
  EmploymentEntry,
  ExternalPlatform,
  OwnerProfileBundle,
  PermissionScope,
  PortfolioProject,
  PortfolioStatus,
  PortfolioVisibility,
  ProfileCollectionSummary,
  SkillCategory,
  SkillItem,
  SkillProficiency,
} from '../../types/profile';
import { useProfiles } from '../../contexts/ProfileContext';

const FIELD_CLS =
  'h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white placeholder:text-white/35 focus:border-[#3462FF] focus:outline-none';
const SELECT_CLS =
  'h-9 w-full rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12.5px] text-white focus:border-[#3462FF] focus:outline-none';

export function DrawerInfoPanel({
  bundle,
  onSaved,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onSaved: () => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [coreForm, setCoreForm] = useState({
    displayName: bundle.core.displayName,
    username: bundle.core.displayUsername,
    professionalTitle: bundle.core.professionalTitle,
    bio: bundle.core.bio,
    location: bundle.core.location,
    website: bundle.core.website,
    organizationAffiliation: bundle.core.organizationAffiliation,
    avatarUrl: bundle.core.avatarUrl || '',
    status: bundle.core.status,
  });
  const [identity, setIdentity] = useState(bundle.identity);
  const [specInput, setSpecInput] = useState(bundle.identity.specializations.join(', '));
  const [langInput, setLangInput] = useState(bundle.identity.programmingLanguages.join(', '));
  const [fwInput, setFwInput] = useState(bundle.identity.frameworksAndTech.join(', '));
  const [spokenInput, setSpokenInput] = useState(bundle.identity.spokenLanguages.join(', '));
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const coreRes = await profiles.updateCoreProfile({
      displayName: coreForm.displayName,
      displayUsername: coreForm.username,
      username: coreForm.username,
      professionalTitle: coreForm.professionalTitle,
      bio: coreForm.bio,
      location: coreForm.location,
      website: coreForm.website,
      organizationAffiliation: coreForm.organizationAffiliation,
      avatarUrl: coreForm.avatarUrl || null,
      status: coreForm.status,
    });
    if (!coreRes.ok) {
      setSaving(false);
      onNotify(coreRes.error);
      return;
    }

    const idRes = await profiles.updateIdentity({
      ...identity,
      title: coreForm.professionalTitle,
      specializations: specInput.split(',').map((s) => s.trim()).filter(Boolean),
      programmingLanguages: langInput.split(',').map((s) => s.trim()).filter(Boolean),
      frameworksAndTech: fwInput.split(',').map((s) => s.trim()).filter(Boolean),
      spokenLanguages: spokenInput.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setSaving(false);
    if (idRes.ok) {
      onSaved();
      onNotify('Saved profile details & identity');
    } else {
      onNotify(idRes.error);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between border-b border-white/[0.1] pb-3">
        <div>
          <h3 className="text-[13.5px] font-semibold text-white">Identity & Availability</h3>
          <p className="font-mono text-[11px] text-white/45">
            pendiv.vercel.app/@{coreForm.username.toLowerCase()}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-intec h-8 rounded-lg px-3.5 text-[12px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Info'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Display Name</label>
          <input
            value={coreForm.displayName}
            onChange={(e) => setCoreForm((p) => ({ ...p, displayName: e.target.value }))}
            className={FIELD_CLS}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Handle (@username)</label>
          <input
            value={coreForm.username}
            onChange={(e) => setCoreForm((p) => ({ ...p, username: e.target.value }))}
            className={`${FIELD_CLS} font-mono`}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-white/50">Professional Title</label>
        <input
          value={coreForm.professionalTitle}
          onChange={(e) => setCoreForm((p) => ({ ...p, professionalTitle: e.target.value }))}
          className={FIELD_CLS}
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-white/50">Biography</label>
        <textarea
          rows={3}
          value={coreForm.bio}
          onChange={(e) => setCoreForm((p) => ({ ...p, bio: e.target.value }))}
          className="w-full rounded-lg border border-white/[0.14] bg-black p-2.5 text-[12.5px] text-white placeholder:text-white/35 focus:border-[#3462FF] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Location</label>
          <input
            value={coreForm.location}
            onChange={(e) => setCoreForm((p) => ({ ...p, location: e.target.value }))}
            placeholder="City, Country"
            className={FIELD_CLS}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Organization</label>
          <input
            value={coreForm.organizationAffiliation}
            onChange={(e) =>
              setCoreForm((p) => ({ ...p, organizationAffiliation: e.target.value }))
            }
            placeholder="Studio or team"
            className={FIELD_CLS}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Website</label>
          <input
            value={coreForm.website}
            onChange={(e) => setCoreForm((p) => ({ ...p, website: e.target.value }))}
            placeholder="https://..."
            className={FIELD_CLS}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Profile Status</label>
          <select
            value={coreForm.status}
            onChange={(e) =>
              setCoreForm((p) => ({ ...p, status: e.target.value as typeof p.status }))
            }
            className={SELECT_CLS}
          >
            <option value="unset">Not shown</option>
            <option value="available">Available</option>
            <option value="building">Building</option>
            <option value="open-to-collab">Open to collab</option>
            <option value="busy">Focused</option>
            <option value="offline">Away</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-white/50">Avatar Image URL (https://)</label>
        <input
          value={coreForm.avatarUrl}
          onChange={(e) => setCoreForm((p) => ({ ...p, avatarUrl: e.target.value }))}
          placeholder="https://..."
          className={FIELD_CLS}
        />
      </div>

      <div className="border-t border-white/[0.1] pt-3 space-y-2.5">
        <h4 className="text-[12px] font-semibold text-white">Availability & Stack</h4>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-white/50">Collaboration</label>
            <select
              value={identity.availability.mode}
              onChange={(e) =>
                setIdentity((p) => ({
                  ...p,
                  availability: { ...p.availability, mode: e.target.value as AvailabilityMode },
                }))
              }
              className={SELECT_CLS}
            >
              <option value="open">Open to collaborate</option>
              <option value="selective">Selective</option>
              <option value="booked">Booked</option>
              <option value="not-looking">Not looking</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-white/50">Experience Level</label>
            <select
              value={identity.experienceLevel}
              onChange={(e) =>
                setIdentity((p) => ({
                  ...p,
                  experienceLevel: e.target.value as typeof p.experienceLevel,
                }))
              }
              className={SELECT_CLS}
            >
              <option value="">Not specified</option>
              {['Junior', 'Mid-Level', 'Senior', 'Staff', 'Principal', 'Founder'].map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Availability Headline</label>
          <input
            value={identity.availability.headline}
            onChange={(e) =>
              setIdentity((p) => ({
                ...p,
                availability: { ...p.availability, headline: e.target.value },
              }))
            }
            className={FIELD_CLS}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Specializations</label>
          <input
            value={specInput}
            onChange={(e) => setSpecInput(e.target.value)}
            placeholder="Design Systems, Frontend Architecture"
            className={FIELD_CLS}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Languages</label>
          <input value={langInput} onChange={(e) => setLangInput(e.target.value)} className={FIELD_CLS} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Frameworks & Tools</label>
          <input value={fwInput} onChange={(e) => setFwInput(e.target.value)} className={FIELD_CLS} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-white/50">Spoken Languages</label>
          <input
            value={spokenInput}
            onChange={(e) => setSpokenInput(e.target.value)}
            className={FIELD_CLS}
          />
        </div>
      </div>
    </form>
  );
}

export function DrawerWorkPanel({
  bundle,
  allResources,
  onSaved,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  allResources: ResourceItem[];
  onSaved: () => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [sub, setSub] = useState<'projects' | 'skills' | 'career' | 'links'>('projects');

  // New Project form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Design Systems');
  const [status, setStatus] = useState<PortfolioStatus>('Released');
  const [visibility, setVisibility] = useState<PortfolioVisibility>('public');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [techTagsRaw, setTechTagsRaw] = useState('');
  const [linkedIds, setLinkedIds] = useState<string[]>([]);

  // Skills & career state
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<SkillCategory>('technical');
  const [newSkillLevel, setNewSkillLevel] = useState<SkillProficiency>('Advanced');

  // External link form
  const [newPlatform, setNewPlatform] = useState<ExternalPlatform>('github');
  const [newHandle, setNewHandle] = useState('');
  const [newUrl, setNewUrl] = useState('');

  // Collections quick create
  const [newColName, setNewColName] = useState('');

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return;
    const res = await profiles.createProject({
      title,
      category,
      status,
      visibility,
      description,
      coverImageUrl,
      websiteUrl,
      repoUrl,
      techTags: techTagsRaw.split(',').map((t) => t.trim()).filter(Boolean),
      linkedPublicationIds: linkedIds,
      featured: true,
    });
    if (res.ok) {
      setTitle('');
      setDescription('');
      setCoverImageUrl('');
      setWebsiteUrl('');
      setRepoUrl('');
      setLinkedIds([]);
      onSaved();
      onNotify('Added portfolio project');
    } else {
      onNotify(res.error);
    }
  };

  const toggleProjectFlag = async (proj: PortfolioProject, key: 'pinned' | 'featured' | 'archived') => {
    const res = await profiles.updateProject(proj.id, { [key]: !proj[key] });
    if (res.ok) {
      onSaved();
      onNotify(`Updated ${proj.title}`);
    }
  };

  const addSkill = async () => {
    const clean = newSkillName.trim();
    if (!clean) return;
    const nextSkill: SkillItem = {
      id: `sk-${Date.now()}`,
      name: clean,
      category: newSkillCat,
      proficiency: newSkillLevel,
      featured: bundle.identity.skills.filter((s) => s.featured).length < 4,
    };
    const res = await profiles.updateIdentity({
      skills: [...bundle.identity.skills, nextSkill],
    });
    if (res.ok) {
      setNewSkillName('');
      onSaved();
      onNotify(`Added skill "${clean}"`);
    }
  };

  const addEmployment = async () => {
    const entry: EmploymentEntry = {
      id: `emp-${Date.now()}`,
      organization: 'Organization',
      role: 'Principal Engineer',
      location: 'Remote',
      startDate: '2025-01',
      endDate: '',
      current: true,
      summary: 'Product engineering and design architecture.',
      highlights: [],
    };
    const res = await profiles.updateIdentity({
      employmentHistory: [entry, ...bundle.identity.employmentHistory],
    });
    if (res.ok) {
      onSaved();
      onNotify('Added role entry');
    }
  };

  const addEducation = async () => {
    const entry: EducationEntry = {
      id: `edu-${Date.now()}`,
      institution: 'University',
      degree: 'B.S.',
      field: 'Computer Science',
      startDate: '2018',
      endDate: '2022',
      current: false,
      description: '',
    };
    const res = await profiles.updateIdentity({
      education: [entry, ...bundle.identity.education],
    });
    if (res.ok) {
      onSaved();
      onNotify('Added education entry');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/[0.12] bg-black p-1">
        {(
          [
            ['projects', 'Projects'],
            ['skills', 'Skills'],
            ['career', 'Career'],
            ['links', 'Links'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            className={`rounded-md py-1.5 text-[11.5px] font-medium ${
              sub === key ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'projects' && (
        <div className="space-y-4">
          <form onSubmit={createProject} className="space-y-2.5 rounded-xl border border-white/[0.12] bg-black/50 p-3.5">
            <div className="text-[12.5px] font-semibold text-white">New Project</div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project title"
              className={FIELD_CLS}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className={FIELD_CLS}
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PortfolioStatus)}
                className={SELECT_CLS}
              >
                {['Concept', 'In Development', 'Beta', 'Released', 'Completed', 'Maintained', 'Archived'].map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  )
                )}
              </select>
            </div>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Concise summary"
              className={FIELD_CLS}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="Live URL (https://...)"
                className={FIELD_CLS}
              />
              <input
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="Repo URL (https://...)"
                className={FIELD_CLS}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="Cover image URL"
                className={FIELD_CLS}
              />
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as PortfolioVisibility)}
                className={SELECT_CLS}
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </div>
            <input
              value={techTagsRaw}
              onChange={(e) => setTechTagsRaw(e.target.value)}
              placeholder="Tags (comma separated)"
              className={FIELD_CLS}
            />
            {allResources.length > 0 && (
              <div>
                <div className="mb-1 text-[11px] text-white/45">Link Pendiv Publications</div>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {allResources.slice(0, 8).map((res) => {
                    const active = linkedIds.includes(res.id);
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() =>
                          setLinkedIds((prev) =>
                            active ? prev.filter((id) => id !== res.id) : [...prev, res.id]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] ${
                          active
                            ? 'border-[#3462FF] bg-[#1F5EFF]/25 text-white'
                            : 'border-white/[0.12] text-white/55'
                        }`}
                      >
                        {res.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <button type="submit" className="btn-intec h-8 w-full rounded-lg text-[12px] font-semibold text-white">
              Add Project
            </button>
          </form>

          <div className="space-y-2">
            {bundle.projects.map((proj) => (
              <div key={proj.id} className="rounded-lg border border-white/[0.12] bg-black/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-white">{proj.title}</div>
                    <div className="font-mono text-[10.5px] text-white/45">
                      {proj.category} · {proj.status} · {proj.visibility}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await profiles.deleteProject(proj.id);
                      if (res.ok) {
                        onSaved();
                        onNotify('Removed project');
                      }
                    }}
                    className="text-white/40 hover:text-red-400"
                    aria-label={`Delete ${proj.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleProjectFlag(proj, 'pinned')}
                    className={`rounded border px-2 py-0.5 text-[11px] ${
                      proj.pinned ? 'border-[#3462FF] text-[#9BB8FF]' : 'border-white/[0.12] text-white/55'
                    }`}
                  >
                    {proj.pinned ? 'Pinned' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleProjectFlag(proj, 'featured')}
                    className={`rounded border px-2 py-0.5 text-[11px] ${
                      proj.featured ? 'border-[#3462FF] text-[#9BB8FF]' : 'border-white/[0.12] text-white/55'
                    }`}
                  >
                    {proj.featured ? 'Featured' : 'Feature'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleProjectFlag(proj, 'archived')}
                    className="rounded border border-white/[0.12] px-2 py-0.5 text-[11px] text-white/55 hover:text-white"
                  >
                    {proj.archived ? 'Unarchive' : 'Archive'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'skills' && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-white/[0.12] bg-black/50 p-3.5">
            <div className="text-[12.5px] font-semibold text-white">Add Skill</div>
            <input
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="e.g. TypeScript, Figma, WebGL"
              className={FIELD_CLS}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSkillCat}
                onChange={(e) => setNewSkillCat(e.target.value as SkillCategory)}
                className={SELECT_CLS}
              >
                <option value="technical">Technical</option>
                <option value="creative">Creative</option>
                <option value="architecture">Architecture</option>
                <option value="tooling">Tooling</option>
              </select>
              <select
                value={newSkillLevel}
                onChange={(e) => setNewSkillLevel(e.target.value as SkillProficiency)}
                className={SELECT_CLS}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Expert">Expert</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void addSkill()}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1F5EFF] text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Skill
            </button>
          </div>

          <div className="space-y-1.5">
            {bundle.identity.skills.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2"
              >
                <div>
                  <div className="text-[12.5px] font-medium text-white">{sk.name}</div>
                  <div className="font-mono text-[10.5px] text-white/45">
                    {sk.category} · {sk.proficiency}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await profiles.updateIdentity({
                        skills: bundle.identity.skills.map((item) =>
                          item.id === sk.id ? { ...item, featured: !item.featured } : item
                        ),
                      });
                      onSaved();
                    }}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                      sk.featured ? 'bg-[#1F5EFF]/25 text-[#9BB8FF]' : 'bg-white/[0.06] text-white/50'
                    }`}
                  >
                    {sk.featured ? 'Featured' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await profiles.updateIdentity({
                        skills: bundle.identity.skills.filter((item) => item.id !== sk.id),
                      });
                      onSaved();
                    }}
                    className="text-white/40 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Badges Featured Selection */}
          <div className="border-t border-white/[0.1] pt-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Award className="h-3.5 w-3.5 text-[#6B97FF]" />
              Pin Featured Badges (up to 4)
            </div>
            <div className="space-y-1.5">
              {bundle.badges
                .filter((b) => b.unlocked)
                .map((b) => (
                  <div
                    key={b.definition.id}
                    className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-[12px]"
                  >
                    <span className="text-white">{b.definition.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const curr = bundle.badges
                          .filter((x) => x.unlocked && x.featured)
                          .map((x) => x.definition.id);
                        const next = b.featured
                          ? curr.filter((id) => id !== b.definition.id)
                          : [...curr, b.definition.id].slice(0, 4);
                        await profiles.updateFeaturedBadges(next);
                        onSaved();
                        onNotify('Updated featured badges');
                      }}
                      className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                        b.featured ? 'bg-[#1F5EFF] text-white' : 'border border-white/[0.14] text-white/55'
                      }`}
                    >
                      {b.featured ? 'Featured' : 'Pin'}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {sub === 'career' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-white">Employment History</span>
            <button
              type="button"
              onClick={() => void addEmployment()}
              className="inline-flex h-7 items-center gap-1 rounded border border-white/[0.16] px-2 text-[11.5px] text-white hover:bg-white/[0.05]"
            >
              <Plus className="h-3 w-3" /> Add Role
            </button>
          </div>
          {bundle.identity.employmentHistory.map((emp, idx) => (
            <div key={emp.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/40 p-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  defaultValue={emp.role}
                  onBlur={async (e) => {
                    const next = bundle.identity.employmentHistory.map((x, i) =>
                      i === idx ? { ...x, role: e.target.value } : x
                    );
                    await profiles.updateIdentity({ employmentHistory: next });
                    onSaved();
                  }}
                  placeholder="Role"
                  className={FIELD_CLS}
                />
                <input
                  defaultValue={emp.organization}
                  onBlur={async (e) => {
                    const next = bundle.identity.employmentHistory.map((x, i) =>
                      i === idx ? { ...x, organization: e.target.value } : x
                    );
                    await profiles.updateIdentity({ employmentHistory: next });
                    onSaved();
                  }}
                  placeholder="Company"
                  className={FIELD_CLS}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  defaultValue={emp.startDate}
                  onBlur={async (e) => {
                    const next = bundle.identity.employmentHistory.map((x, i) =>
                      i === idx ? { ...x, startDate: e.target.value } : x
                    );
                    await profiles.updateIdentity({ employmentHistory: next });
                    onSaved();
                  }}
                  placeholder="Start (2024-01)"
                  className={`${FIELD_CLS} font-mono`}
                />
                <input
                  defaultValue={emp.endDate}
                  onBlur={async (e) => {
                    const next = bundle.identity.employmentHistory.map((x, i) =>
                      i === idx ? { ...x, endDate: e.target.value, current: !e.target.value } : x
                    );
                    await profiles.updateIdentity({ employmentHistory: next });
                    onSaved();
                  }}
                  placeholder="End (blank = current)"
                  className={`${FIELD_CLS} font-mono`}
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await profiles.updateIdentity({
                    employmentHistory: bundle.identity.employmentHistory.filter((_, i) => i !== idx),
                  });
                  onSaved();
                }}
                className="text-[11px] text-red-400 hover:underline"
              >
                Remove role
              </button>
            </div>
          ))}

          <div className="flex items-center justify-between border-t border-white/[0.1] pt-3">
            <span className="text-[12.5px] font-semibold text-white">Education</span>
            <button
              type="button"
              onClick={() => void addEducation()}
              className="inline-flex h-7 items-center gap-1 rounded border border-white/[0.16] px-2 text-[11.5px] text-white hover:bg-white/[0.05]"
            >
              <Plus className="h-3 w-3" /> Add Entry
            </button>
          </div>
          {bundle.identity.education.map((edu, idx) => (
            <div key={edu.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/40 p-3">
              <input
                defaultValue={edu.institution}
                onBlur={async (e) => {
                  const next = bundle.identity.education.map((x, i) =>
                    i === idx ? { ...x, institution: e.target.value } : x
                  );
                  await profiles.updateIdentity({ education: next });
                  onSaved();
                }}
                placeholder="Institution"
                className={FIELD_CLS}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  defaultValue={edu.degree}
                  onBlur={async (e) => {
                    const next = bundle.identity.education.map((x, i) =>
                      i === idx ? { ...x, degree: e.target.value } : x
                    );
                    await profiles.updateIdentity({ education: next });
                    onSaved();
                  }}
                  placeholder="Degree"
                  className={FIELD_CLS}
                />
                <input
                  defaultValue={edu.field}
                  onBlur={async (e) => {
                    const next = bundle.identity.education.map((x, i) =>
                      i === idx ? { ...x, field: e.target.value } : x
                    );
                    await profiles.updateIdentity({ education: next });
                    onSaved();
                  }}
                  placeholder="Field"
                  className={FIELD_CLS}
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await profiles.updateIdentity({
                    education: bundle.identity.education.filter((_, i) => i !== idx),
                  });
                  onSaved();
                }}
                className="text-[11px] text-red-400 hover:underline"
              >
                Remove entry
              </button>
            </div>
          ))}
        </div>
      )}

      {sub === 'links' && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-white/[0.12] bg-black/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Link2 className="h-3.5 w-3.5 text-[#6B97FF]" />
              Add Social / External Link
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newPlatform}
                onChange={(e) => setNewPlatform(e.target.value as ExternalPlatform)}
                className={SELECT_CLS}
              >
                {['github', 'gitlab', 'linkedin', 'x', 'behance', 'dribbble', 'figma', 'youtube', 'website', 'custom'].map(
                  (p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  )
                )}
              </select>
              <input
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="@handle"
                className={FIELD_CLS}
              />
            </div>
            <input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className={FIELD_CLS}
            />
            <button
              type="button"
              onClick={async () => {
                if (!newUrl.trim()) return;
                const next = [
                  ...bundle.integrations,
                  {
                    id: `int-${Date.now()}`,
                    platform: newPlatform,
                    label: newPlatform.charAt(0).toUpperCase() + newPlatform.slice(1),
                    handle: newHandle.trim() || newPlatform,
                    url: newUrl.trim(),
                    connected: true,
                    visible: true,
                  },
                ];
                await profiles.updateIntegrations(next);
                setNewHandle('');
                setNewUrl('');
                onSaved();
                onNotify('Added external link');
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1F5EFF] text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Link
            </button>
          </div>

          <div className="space-y-1.5">
            {bundle.integrations.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium text-white">
                    {item.label}{' '}
                    <span className="font-mono text-[11px] text-white/45">{item.handle}</span>
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-[#6B97FF]">{item.url}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = bundle.integrations.map((x) =>
                        x.id === item.id ? { ...x, visible: !x.visible } : x
                      );
                      await profiles.updateIntegrations(next);
                      onSaved();
                    }}
                    className="rounded border border-white/[0.14] px-2 py-0.5 text-[11px] text-white/75"
                  >
                    {item.visible ? <Check className="inline h-3 w-3 mr-1 text-emerald-400" /> : null}
                    {item.visible ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await profiles.updateIntegrations(
                        bundle.integrations.filter((x) => x.id !== item.id)
                      );
                      onSaved();
                    }}
                    className="text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Collections Quick Manager */}
          <div className="border-t border-white/[0.1] pt-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <FolderOpen className="h-3.5 w-3.5 text-[#6B97FF]" />
              Profile Collections
            </div>
            <div className="flex gap-1.5">
              <input
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New collection name"
                className={FIELD_CLS}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newColName.trim()) return;
                  const created: ProfileCollectionSummary = {
                    id: `pcol-${Date.now()}`,
                    ownerId: bundle.core.userId,
                    name: newColName.trim(),
                    description: '',
                    coverImageUrl: '',
                    accentColor: '#3462FF',
                    visibility: 'public',
                    collaborative: false,
                    collaboratorUsernames: [],
                    resourceIds: allResources.slice(0, 2).map((r) => r.id),
                    savesCount: 0,
                    updatedAt: new Date().toISOString(),
                  };
                  await profiles.updateProfileCollections([created, ...bundle.collections]);
                  setNewColName('');
                  onSaved();
                  onNotify('Created profile collection');
                }}
                className="h-9 shrink-0 rounded-lg bg-[#1F5EFF] px-3 text-[12px] font-medium text-white"
              >
                Add
              </button>
            </div>
            {bundle.collections.map((col) => (
              <div
                key={col.id}
                className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-[12px]"
              >
                <span className="truncate text-white">{col.name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await profiles.updateProfileCollections(
                      bundle.collections.map((c) =>
                        c.id === col.id
                          ? { ...c, visibility: c.visibility === 'public' ? 'private' : 'public' }
                          : c
                      )
                    );
                    onSaved();
                  }}
                  className="rounded border border-white/[0.14] px-2 py-0.5 text-[10.5px] text-white/75"
                >
                  {col.visibility}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function DrawerManagePanel({
  bundle,
  onSaved,
  onSelectUsername,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onSaved: () => void;
  onSelectUsername: (u: string) => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [sub, setSub] = useState<'analytics' | 'inbox' | 'privacy'>('analytics');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [privacy, setPrivacy] = useState(bundle.privacy);

  const analytics = bundle.analytics;
  const series = analytics.seriesByPeriod[period];
  const maxVal = Math.max(1, ...series.map((s) => s.views));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.12] bg-black p-1">
        {(
          [
            ['analytics', 'Analytics'],
            ['inbox', 'Inbox & Feed'],
            ['privacy', 'Privacy'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            className={`rounded-md py-1.5 text-[11.5px] font-medium ${
              sub === key ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Profile Views', value: analytics.totalProfileViews },
              { label: 'Unique Visitors', value: analytics.uniqueVisitors },
              { label: 'Followers', value: analytics.followersCount },
              { label: 'Collection Saves', value: analytics.collectionSaves },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-white/[0.12] bg-black/45 p-3">
                <div className="font-mono text-[18px] font-semibold tabular-nums text-white">
                  {kpi.value.toLocaleString()}
                </div>
                <div className="text-[11px] text-white/50">{kpi.label}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-white/[0.12] bg-black/45 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <BarChart3 className="h-3.5 w-3.5 text-[#6B97FF]" />
                Recorded Traffic
              </span>
              <div className="flex rounded border border-white/[0.12] bg-black p-0.5">
                {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`rounded px-1.5 py-0.5 text-[10.5px] capitalize ${
                      period === p ? 'bg-[#1F5EFF] text-white' : 'text-white/50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex h-28 items-end gap-1.5 pt-2">
              {series.map((pt) => (
                <div key={pt.label} className="flex flex-1 flex-col items-center gap-1">
                  <div className="font-mono text-[9.5px] text-white/50 tabular-nums">{pt.views}</div>
                  <div className="flex w-full flex-1 items-end rounded-t bg-white/[0.04]">
                    <div
                      className="w-full rounded-t bg-[#3462FF]"
                      style={{ height: `${Math.max(5, Math.round((pt.views / maxVal) * 100))}%` }}
                    />
                  </div>
                  <div className="truncate font-mono text-[9.5px] text-white/45">{pt.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[12px] font-semibold text-white">Public Stat Visibility</div>
            {(
              [
                ['showProfileViews', 'Show Profile Views'],
                ['showUniqueVisitors', 'Show Unique Visitors'],
                ['showFollowers', 'Show Followers Count'],
                ['showProjectCount', 'Show Project Count'],
                ['showPublicationsCount', 'Show Publications Count'],
                ['showTotalDownloads', 'Show Downloads'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[12px] text-white/80"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={analytics.publicStatsConfig[key]}
                  onChange={async () => {
                    const next = {
                      ...analytics.publicStatsConfig,
                      [key]: !analytics.publicStatsConfig[key],
                    };
                    await profiles.updatePrivacyAndStats({ publicStatsConfig: next });
                    onSaved();
                  }}
                  className="pendiv-checkbox-input"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {sub === 'inbox' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Mail className="h-3.5 w-3.5 text-[#6B97FF]" />
              Messages ({bundle.threads.length})
            </div>
            {bundle.threads.length === 0 ? (
              <p className="text-[12px] text-white/45">No direct messages yet.</p>
            ) : (
              bundle.threads.map((thr) => {
                const other =
                  thr.participants.find((p) => p.userId !== bundle.core.userId) ?? thr.participants[0];
                const msgs = bundle.messagesByThread[thr.id] ?? [];
                return (
                  <div key={thr.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/45 p-3">
                    <button
                      type="button"
                      onClick={() => onSelectUsername(other.username)}
                      className="text-[12.5px] font-semibold text-white hover:underline"
                    >
                      {other.displayName} (@{other.username})
                    </button>
                    <div className="max-h-28 space-y-1 overflow-y-auto text-[11.5px]">
                      {msgs.map((m) => (
                        <div key={m.id}>
                          <span className="text-[#9BB8FF]">{m.senderName}: </span>
                          <span className="text-white/80">{m.body}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={replyText[thr.id] ?? ''}
                        onChange={(e) => setReplyText((p) => ({ ...p, [thr.id]: e.target.value }))}
                        placeholder="Reply…"
                        className={FIELD_CLS}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const txt = (replyText[thr.id] ?? '').trim();
                          if (!txt) return;
                          await profiles.sendDirectMessage(other.username, {
                            body: txt,
                            kind: 'message',
                          });
                          setReplyText((p) => ({ ...p, [thr.id]: '' }));
                          onSaved();
                          onNotify('Reply sent');
                        }}
                        className="h-9 shrink-0 rounded-lg bg-[#1F5EFF] px-3 text-[12px] font-medium text-white"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {bundle.collaborationInvites.length > 0 && (
            <div className="space-y-2 border-t border-white/[0.1] pt-3">
              <div className="text-[12.5px] font-semibold text-white">Collaboration Invites</div>
              {bundle.collaborationInvites.map((inv) => (
                <div key={inv.id} className="rounded-lg border border-white/[0.1] bg-black/45 p-3 text-[12px]">
                  <div className="flex justify-between">
                    <span className="font-medium text-white">{inv.projectTitle}</span>
                    <span className="font-mono text-[10.5px] text-[#6B97FF]">{inv.status}</span>
                  </div>
                  <div className="mt-1 text-white/55">
                    @{inv.fromUsername} · {inv.roleProposed}
                  </div>
                  {inv.toUserId === bundle.core.userId && inv.status === 'pending' && (
                    <div className="mt-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.respondCollabInvite(inv.id, 'accepted');
                          onSaved();
                        }}
                        className="rounded bg-[#1F5EFF] px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.respondCollabInvite(inv.id, 'declined');
                          onSaved();
                        }}
                        className="rounded border border-white/[0.14] px-2.5 py-1 text-[11px] text-white/70"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Testimonials Moderation */}
          <div className="space-y-2 border-t border-white/[0.1] pt-3">
            <div className="text-[12.5px] font-semibold text-white">Testimonials Moderation</div>
            {bundle.testimonials.length === 0 ? (
              <p className="text-[12px] text-white/45">No recommendations received yet.</p>
            ) : (
              bundle.testimonials.map((t) => (
                <div key={t.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/45 p-3 text-[12px]">
                  <div className="text-white/85">“{t.text}”</div>
                  <div className="font-mono text-[10.5px] text-white/45">
                    {t.authorName} · {t.status}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.moderateTestimonial(t.id, 'approved');
                        onSaved();
                      }}
                      className="rounded border border-emerald-500/35 px-2 py-0.5 text-[11px] text-emerald-300"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.moderateTestimonial(t.id, 'hidden');
                        onSaved();
                      }}
                      className="rounded border border-white/[0.14] px-2 py-0.5 text-[11px] text-white/70"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.deleteTestimonial(t.id);
                        onSaved();
                      }}
                      className="rounded border border-red-500/30 px-2 py-0.5 text-[11px] text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Activity Public / Private */}
          <div className="space-y-2 border-t border-white/[0.1] pt-3">
            <div className="text-[12.5px] font-semibold text-white">Activity Log Visibility</div>
            {bundle.activity.slice(0, 8).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-[12px]"
              >
                <span className="truncate text-white/85">{act.title}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await profiles.toggleActivityPublic(act.id, !act.isPublic);
                    onSaved();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-white/[0.14] px-2 py-0.5 text-[11px] text-white/70"
                >
                  {act.isPublic ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  {act.isPublic ? 'Public' : 'Private'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'privacy' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.1] pb-3">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Shield className="h-3.5 w-3.5 text-[#6B97FF]" />
              Privacy, SEO & Domain
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await profiles.updatePrivacyAndStats({ privacy });
                onSaved();
                onNotify(res.ok ? 'Saved privacy & SEO settings' : res.error || 'Failed');
              }}
              className="btn-intec h-8 rounded-lg px-3.5 text-[12px] font-semibold text-white"
            >
              Save
            </button>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-white/50">Profile Visibility</label>
            <select
              value={privacy.profileVisibility}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  profileVisibility: e.target.value as 'public' | 'private',
                }))
              }
              className={SELECT_CLS}
            >
              <option value="public">Public (/@{bundle.core.username})</option>
              <option value="private">Private (Owner only)</option>
            </select>
          </div>

          {(
            [
              ['showProjects', 'Show Portfolio Projects'],
              ['showCollections', 'Show Public Collections'],
              ['showActivity', 'Show Activity Stream'],
              ['showFollowersList', 'Show Followers List'],
              ['showFollowingList', 'Show Following List'],
              ['requireTestimonialApproval', 'Approve Testimonials First'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[12px] text-white/80"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(privacy[key])}
                onChange={(e) => setPrivacy((p) => ({ ...p, [key]: e.target.checked }))}
                className="pendiv-checkbox-input"
              />
            </label>
          ))}

          {(
            [
              ['allowDirectMessages', 'Direct Messages'],
              ['allowEndorsements', 'Skill Endorsements'],
              ['allowTestimonials', 'Recommendations'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between text-[12px]">
              <span className="text-white/70">{label}</span>
              <select
                value={privacy[key]}
                onChange={(e) =>
                  setPrivacy((p) => ({ ...p, [key]: e.target.value as PermissionScope }))
                }
                className="h-8 rounded-lg border border-white/[0.14] bg-black px-2 text-[11.5px] text-white"
              >
                <option value="everyone">Everyone</option>
                <option value="followers">Followers</option>
                <option value="none">No one</option>
              </select>
            </div>
          ))}

          <div className="space-y-2 border-t border-white/[0.1] pt-3">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Globe className="h-3.5 w-3.5 text-[#6B97FF]" />
              SEO & Custom Domain
            </div>
            <input
              value={privacy.seo.customTitle}
              onChange={(e) =>
                setPrivacy((p) => ({ ...p, seo: { ...p.seo, customTitle: e.target.value } }))
              }
              placeholder="Custom SEO title"
              className={FIELD_CLS}
            />
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[12px] text-white/80">
              <span>Allow search indexing</span>
              <input
                type="checkbox"
                checked={privacy.seo.allowSearchIndexing}
                onChange={(e) =>
                  setPrivacy((p) => ({
                    ...p,
                    seo: { ...p.seo, allowSearchIndexing: e.target.checked },
                  }))
                }
                className="pendiv-checkbox-input"
              />
            </label>
            <input
              value={privacy.customDomain.domain}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  customDomain: {
                    ...p.customDomain,
                    domain: e.target.value,
                    status: e.target.value.trim() ? 'pending-dns' : 'unconfigured',
                  },
                }))
              }
              placeholder="portfolio.yourdomain.com"
              className={`${FIELD_CLS} font-mono`}
            />
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(Object.keys(privacy.activeActivityCategories) as ActivityCategory[]).map((cat) => (
                <label
                  key={cat}
                  className="flex cursor-pointer items-center justify-between rounded border border-white/[0.08] bg-black/35 px-2 py-1 text-[11px] capitalize text-white/75"
                >
                  <span>{cat}</span>
                  <input
                    type="checkbox"
                    checked={privacy.activeActivityCategories[cat]}
                    onChange={(e) =>
                      setPrivacy((p) => ({
                        ...p,
                        activeActivityCategories: {
                          ...p.activeActivityCategories,
                          [cat]: e.target.checked,
                        },
                      }))
                    }
                    className="pendiv-checkbox-input"
                  />
                </label>
              ))}
            </div>
          </div>

          {bundle.blockedUsers.length > 0 && (
            <div className="space-y-1.5 border-t border-white/[0.1] pt-3">
              <div className="text-[12px] font-semibold text-white">Blocked / Restricted</div>
              {bundle.blockedUsers.map((b) => (
                <div
                  key={b.userId}
                  className="flex items-center justify-between rounded border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-[11.5px]"
                >
                  <span className="text-white/80">@{b.username}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await profiles.unblockUser(b.userId);
                      onSaved();
                    }}
                    className="text-[#6B97FF] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const a = document.createElement('a');
              a.href = '/api/profiles/me/export';
              a.download = `${bundle.core.username}-pendiv-data.json`;
              a.click();
            }}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.16] text-[12px] font-medium text-white hover:bg-white/[0.05]"
          >
            <Download className="h-3.5 w-3.5" /> Export Full Account JSON
          </button>
        </div>
      )}
    </div>
  );
}
