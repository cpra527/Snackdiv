import { useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  Link2,
  Lock,
  Mail,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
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
  SkillCategory,
  SkillItem,
  SkillProficiency,
} from '../../types/profile';
import { useProfiles } from '../../contexts/ProfileContext';

export function IdentityManagerTab({
  bundle,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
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
    statusMessage: bundle.core.statusMessage,
  });

  const [identity, setIdentity] = useState(bundle.identity);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<SkillCategory>('technical');
  const [newSkillLevel, setNewSkillLevel] = useState<SkillProficiency>('Advanced');
  const [langInput, setLangInput] = useState(bundle.identity.programmingLanguages.join(', '));
  const [fwInput, setFwInput] = useState(bundle.identity.frameworksAndTech.join(', '));
  const [specInput, setSpecInput] = useState(bundle.identity.specializations.join(', '));
  const [spokenInput, setSpokenInput] = useState(bundle.identity.spokenLanguages.join(', '));
  const [saving, setSaving] = useState(false);

  const saveAllIdentity = async () => {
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
      statusMessage: coreForm.statusMessage,
    });
    if (!coreRes.ok) {
      setSaving(false);
      onNotify(coreRes.error);
      return;
    }

    const idRes = await profiles.updateIdentity({
      ...identity,
      title: coreForm.professionalTitle,
      programmingLanguages: langInput.split(',').map((s) => s.trim()).filter(Boolean),
      frameworksAndTech: fwInput.split(',').map((s) => s.trim()).filter(Boolean),
      specializations: specInput.split(',').map((s) => s.trim()).filter(Boolean),
      spokenLanguages: spokenInput.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setSaving(false);
    onNotify(idRes.ok ? 'Saved core profile & professional identity' : idRes.error);
  };

  const addSkill = () => {
    const clean = newSkillName.trim();
    if (!clean) return;
    const item: SkillItem = {
      id: `sk-${Date.now()}`,
      name: clean,
      category: newSkillCat,
      proficiency: newSkillLevel,
      featured: identity.skills.filter((s) => s.featured).length < 4,
    };
    setIdentity((prev) => ({ ...prev, skills: [...prev.skills, item] }));
    setNewSkillName('');
  };

  const addEmployment = () => {
    const entry: EmploymentEntry = {
      id: `emp-${Date.now()}`,
      organization: 'Organization',
      role: 'Senior Engineer',
      location: 'Remote',
      startDate: '2025-01',
      endDate: '',
      current: true,
      summary: 'Leading product architecture and design systems.',
      highlights: [],
    };
    setIdentity((prev) => ({
      ...prev,
      employmentHistory: [entry, ...prev.employmentHistory],
    }));
  };

  const addEducation = () => {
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
    setIdentity((prev) => ({
      ...prev,
      education: [entry, ...prev.education],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.14] bg-[#080A10] p-4">
        <div>
          <h3 className="text-[16px] font-semibold text-white">Core Identity & Public Handle</h3>
          <p className="text-[12.5px] text-white/55">
            Your public URL is <span className="font-mono text-[#6B97FF]">/@{coreForm.username.toLowerCase()}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={saveAllIdentity}
          disabled={saving}
          className="btn-intec h-9 rounded-lg px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Identity Changes'}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/[0.14] bg-[#07090F] p-5">
          <h4 className="text-[14px] font-semibold text-white">Personal & Header Details</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] text-white/55">Display Name</label>
              <input
                value={coreForm.displayName}
                onChange={(e) => setCoreForm((p) => ({ ...p, displayName: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-white/55">Username (/@handle)</label>
              <input
                value={coreForm.username}
                onChange={(e) => setCoreForm((p) => ({ ...p, username: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 font-mono text-[13px] text-white"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-white/55">Professional Title</label>
            <input
              value={coreForm.professionalTitle}
              onChange={(e) => setCoreForm((p) => ({ ...p, professionalTitle: e.target.value }))}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-white/55">Biography</label>
            <textarea
              rows={3}
              value={coreForm.bio}
              onChange={(e) => setCoreForm((p) => ({ ...p, bio: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-white/[0.14] bg-black p-3 text-[13px] text-white"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] text-white/55">Location (optional)</label>
              <input
                value={coreForm.location}
                onChange={(e) => setCoreForm((p) => ({ ...p, location: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-white/55">Organization Affiliation</label>
              <input
                value={coreForm.organizationAffiliation}
                onChange={(e) => setCoreForm((p) => ({ ...p, organizationAffiliation: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] text-white/55">Website URL</label>
              <input
                value={coreForm.website}
                onChange={(e) => setCoreForm((p) => ({ ...p, website: e.target.value }))}
                placeholder="https://..."
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-white/55">Profile Status</label>
              <select
                value={coreForm.status}
                onChange={(e) =>
                  setCoreForm((p) => ({ ...p, status: e.target.value as typeof p.status }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              >
                <option value="available">Available</option>
                <option value="building">Building</option>
                <option value="open-to-collab">Open to collab</option>
                <option value="busy">Focused / Busy</option>
                <option value="offline">Away</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[11px] text-white/55">Custom Avatar Image URL (https://)</label>
            <input
              value={coreForm.avatarUrl}
              onChange={(e) => setCoreForm((p) => ({ ...p, avatarUrl: e.target.value }))}
              placeholder="https://..."
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-white/[0.14] bg-[#07090F] p-5">
          <h4 className="text-[14px] font-semibold text-white">Skills, Stack & Availability</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] text-white/55">Experience Level</label>
              <select
                value={identity.experienceLevel}
                onChange={(e) =>
                  setIdentity((p) => ({
                    ...p,
                    experienceLevel: e.target.value as typeof p.experienceLevel,
                  }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              >
                {['Junior', 'Mid-Level', 'Senior', 'Staff', 'Principal', 'Founder'].map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-white/55">Collaboration Availability</label>
              <select
                value={identity.availability.mode}
                onChange={(e) =>
                  setIdentity((p) => ({
                    ...p,
                    availability: { ...p.availability, mode: e.target.value as AvailabilityMode },
                  }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
              >
                <option value="open">Open to collaborate</option>
                <option value="selective">Selective</option>
                <option value="booked">Booked</option>
                <option value="not-looking">Not looking</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[11px] text-white/55">Availability Headline</label>
            <input
              value={identity.availability.headline}
              onChange={(e) =>
                setIdentity((p) => ({
                  ...p,
                  availability: { ...p.availability, headline: e.target.value },
                }))
              }
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-white/55">Specializations (comma separated)</label>
            <input
              value={specInput}
              onChange={(e) => setSpecInput(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-white/55">Programming Languages</label>
            <input
              value={langInput}
              onChange={(e) => setLangInput(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-white/55">Frameworks & Technologies</label>
            <input
              value={fwInput}
              onChange={(e) => setFwInput(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-white/55">Spoken Languages</label>
            <input
              value={spokenInput}
              onChange={(e) => setSpokenInput(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
            />
          </div>
        </div>
      </div>

      {/* Categorized Skills Manager */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-4">
        <h4 className="text-[14px] font-semibold text-white">Categorized Skills</h4>
        <div className="flex flex-wrap gap-2">
          <input
            value={newSkillName}
            onChange={(e) => setNewSkillName(e.target.value)}
            placeholder="Add skill (e.g. WebGL, Figma)"
            className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
          />
          <select
            value={newSkillCat}
            onChange={(e) => setNewSkillCat(e.target.value as SkillCategory)}
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          >
            <option value="technical">Technical</option>
            <option value="creative">Creative</option>
            <option value="architecture">Architecture</option>
            <option value="tooling">Tooling</option>
          </select>
          <select
            value={newSkillLevel}
            onChange={(e) => setNewSkillLevel(e.target.value as SkillProficiency)}
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
            <option value="Expert">Expert</option>
          </select>
          <button
            type="button"
            onClick={addSkill}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3462FF]/45 bg-[#1F5EFF]/20 px-3 text-[12.5px] font-medium text-white hover:bg-[#1F5EFF]/30"
          >
            <Plus className="h-3.5 w-3.5" /> Add Skill
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {identity.skills.map((sk) => (
            <div
              key={sk.id}
              className="flex items-center justify-between rounded-lg border border-white/[0.12] bg-black/50 px-3 py-2"
            >
              <div>
                <div className="text-[13px] font-medium text-white">{sk.name}</div>
                <div className="font-mono text-[10.5px] text-white/50">
                  {sk.category} · {sk.proficiency}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setIdentity((p) => ({
                      ...p,
                      skills: p.skills.map((item) =>
                        item.id === sk.id ? { ...item, featured: !item.featured } : item
                      ),
                    }))
                  }
                  className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                    sk.featured
                      ? 'bg-[#1F5EFF]/25 text-[#9BB8FF]'
                      : 'bg-white/[0.06] text-white/50'
                  }`}
                >
                  {sk.featured ? 'Featured' : 'Standard'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setIdentity((p) => ({
                      ...p,
                      skills: p.skills.filter((item) => item.id !== sk.id),
                    }))
                  }
                  className="text-white/40 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Employment & Education */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[14px] font-semibold text-white">Employment History</h4>
            <button
              type="button"
              onClick={addEmployment}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.16] px-2.5 text-[12px] text-white hover:bg-white/[0.05]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Role
            </button>
          </div>
          {identity.employmentHistory.map((emp, idx) => (
            <div key={emp.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/50 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={emp.role}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      employmentHistory: p.employmentHistory.map((x, i) =>
                        i === idx ? { ...x, role: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Role"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 text-[12.5px] text-white"
                />
                <input
                  value={emp.organization}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      employmentHistory: p.employmentHistory.map((x, i) =>
                        i === idx ? { ...x, organization: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Company"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 text-[12.5px] text-white"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={emp.startDate}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      employmentHistory: p.employmentHistory.map((x, i) =>
                        i === idx ? { ...x, startDate: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Start (e.g. 2024-01)"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 font-mono text-[12px] text-white"
                />
                <input
                  value={emp.endDate}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      employmentHistory: p.employmentHistory.map((x, i) =>
                        i === idx ? { ...x, endDate: e.target.value, current: !e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="End (leave blank if current)"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 font-mono text-[12px] text-white"
                />
              </div>
              <textarea
                rows={2}
                value={emp.summary}
                onChange={(e) =>
                  setIdentity((p) => ({
                    ...p,
                    employmentHistory: p.employmentHistory.map((x, i) =>
                      i === idx ? { ...x, summary: e.target.value } : x
                    ),
                  }))
                }
                className="w-full rounded border border-white/[0.12] bg-black p-2 text-[12px] text-white"
              />
              <button
                type="button"
                onClick={() =>
                  setIdentity((p) => ({
                    ...p,
                    employmentHistory: p.employmentHistory.filter((_, i) => i !== idx),
                  }))
                }
                className="text-[11.5px] text-red-400 hover:underline"
              >
                Remove role
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[14px] font-semibold text-white">Education</h4>
            <button
              type="button"
              onClick={addEducation}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.16] px-2.5 text-[12px] text-white hover:bg-white/[0.05]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Education
            </button>
          </div>
          {identity.education.map((edu, idx) => (
            <div key={edu.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/50 p-3">
              <input
                value={edu.institution}
                onChange={(e) =>
                  setIdentity((p) => ({
                    ...p,
                    education: p.education.map((x, i) =>
                      i === idx ? { ...x, institution: e.target.value } : x
                    ),
                  }))
                }
                placeholder="Institution"
                className="h-8 w-full rounded border border-white/[0.12] bg-black px-2.5 text-[12.5px] text-white"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={edu.degree}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      education: p.education.map((x, i) =>
                        i === idx ? { ...x, degree: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Degree"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 text-[12.5px] text-white"
                />
                <input
                  value={edu.field}
                  onChange={(e) =>
                    setIdentity((p) => ({
                      ...p,
                      education: p.education.map((x, i) =>
                        i === idx ? { ...x, field: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Field of study"
                  className="h-8 rounded border border-white/[0.12] bg-black px-2.5 text-[12.5px] text-white"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setIdentity((p) => ({
                    ...p,
                    education: p.education.filter((_, i) => i !== idx),
                  }))
                }
                className="text-[11.5px] text-red-400 hover:underline"
              >
                Remove entry
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PortfolioManagerTab({
  bundle,
  allResources,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  allResources: ResourceItem[];
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Design Systems');
  const [status, setStatus] = useState<PortfolioStatus>('Released');
  const [visibility, setVisibility] = useState<PortfolioVisibility>('public');
  const [description, setDescription] = useState('');
  const [caseStudy, setCaseStudy] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [techTagsRaw, setTechTagsRaw] = useState('React, TypeScript, Tailwind CSS');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [linkedIds, setLinkedIds] = useState<string[]>([]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return;
    const res = await profiles.createProject({
      title,
      category,
      status,
      visibility,
      description,
      caseStudy,
      coverImageUrl,
      techTags: techTagsRaw.split(',').map((t) => t.trim()).filter(Boolean),
      websiteUrl,
      repoUrl,
      linkedPublicationIds: linkedIds,
      featured: true,
    });
    if (res.ok) {
      setTitle('');
      setDescription('');
      setCaseStudy('');
      setCoverImageUrl('');
      setWebsiteUrl('');
      setRepoUrl('');
      setLinkedIds([]);
      onNotify('Portfolio project published');
    } else {
      onNotify(res.error);
    }
  };

  const toggleProjectFlag = async (proj: PortfolioProject, key: 'pinned' | 'featured' | 'archived') => {
    const res = await profiles.updateProject(proj.id, { [key]: !proj[key] });
    if (res.ok) onNotify(`Updated ${proj.title}`);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-white/[0.14] bg-[#07090F] p-5">
        <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <FolderKanban className="h-4 w-4 text-[#6B97FF]" />
          Add Portfolio Project
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Project title"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white sm:col-span-2"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PortfolioStatus)}
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          >
            {['Concept', 'In Development', 'Beta', 'Released', 'Completed', 'Maintained', 'Archived'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
          />
          <input
            value={techTagsRaw}
            onChange={(e) => setTechTagsRaw(e.target.value)}
            placeholder="Tech tags (comma separated)"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
          />
        </div>
        <textarea
          rows={2}
          value={caseStudy}
          onChange={(e) => setCaseStudy(e.target.value)}
          placeholder="Detailed case study / engineering notes (optional)"
          className="w-full rounded-lg border border-white/[0.14] bg-black p-3 text-[13px] text-white"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="Live URL (https://...)"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          />
          <input
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="GitHub / GitLab repo URL"
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          />
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as PortfolioVisibility)}
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          >
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </div>
        <div>
          <label className="text-[11.5px] text-white/55">Cover Image URL (https:// optional)</label>
          <input
            value={coverImageUrl}
            onChange={(e) => setCoverImageUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          />
        </div>

        {allResources.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11.5px] text-white/55">
              Link Existing Pendiv Publications (referenced by ID, zero duplication)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allResources.slice(0, 10).map((res) => {
                const selected = linkedIds.includes(res.id);
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() =>
                      setLinkedIds((prev) =>
                        selected ? prev.filter((id) => id !== res.id) : [...prev, res.id]
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-[11.5px] transition-colors ${
                      selected
                        ? 'border-[#3462FF] bg-[#1F5EFF]/25 text-white'
                        : 'border-white/[0.12] bg-black text-white/60 hover:text-white'
                    }`}
                  >
                    {res.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button type="submit" className="btn-intec h-9 rounded-lg px-4 text-[12.5px] font-semibold text-white">
          Add Project to Portfolio
        </button>
      </form>

      <div className="space-y-2.5">
        {bundle.projects.map((proj) => (
          <div
            key={proj.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.12] bg-[#07090F] p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-semibold text-white">{proj.title}</span>
                <span className="font-mono text-[11px] text-[#6B97FF]">{proj.status}</span>
                <span className="font-mono text-[11px] text-white/45">({proj.visibility})</span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/55">{proj.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleProjectFlag(proj, 'pinned')}
                className={`rounded-md border px-2.5 py-1 text-[11.5px] ${
                  proj.pinned ? 'border-[#3462FF] text-[#9BB8FF]' : 'border-white/[0.12] text-white/55'
                }`}
              >
                {proj.pinned ? 'Pinned' : 'Pin'}
              </button>
              <button
                type="button"
                onClick={() => toggleProjectFlag(proj, 'featured')}
                className={`rounded-md border px-2.5 py-1 text-[11.5px] ${
                  proj.featured ? 'border-[#3462FF] text-[#9BB8FF]' : 'border-white/[0.12] text-white/55'
                }`}
              >
                {proj.featured ? 'Featured' : 'Feature'}
              </button>
              <button
                type="button"
                onClick={() => toggleProjectFlag(proj, 'archived')}
                className="rounded-md border border-white/[0.12] px-2.5 py-1 text-[11.5px] text-white/60 hover:text-white"
              >
                {proj.archived ? 'Unarchive' : 'Archive'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await profiles.deleteProject(proj.id);
                  if (res.ok) onNotify('Removed project');
                }}
                className="rounded-md border border-red-500/30 px-2.5 py-1 text-[11.5px] text-red-300 hover:bg-red-500/15"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SocialAndBadgesTab({
  bundle,
  onSelectUsername,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onSelectUsername: (u: string) => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      {/* Earned Badges & Featured Selection */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
              <Award className="h-4 w-4 text-[#6B97FF]" />
              Achievements & Featured Badges
            </h4>
            <p className="text-[12px] text-white/55">
              Earned exclusively through verified creator milestones. Click Featured to highlight up to 4 on your public profile.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {bundle.badges.map((item) => (
            <div
              key={item.definition.id}
              className={`rounded-xl border p-3.5 ${
                item.unlocked
                  ? 'border-white/[0.16] bg-black/50'
                  : 'border-white/[0.08] bg-black/25 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[13px] font-semibold text-white">{item.definition.name}</div>
                  <div className="font-mono text-[10.5px] text-[#6B97FF]">{item.definition.rarity}</div>
                </div>
                {item.unlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      const currentFeatured = bundle.badges
                        .filter((b) => b.unlocked && b.featured)
                        .map((b) => b.definition.id);
                      const next = item.featured
                        ? currentFeatured.filter((id) => id !== item.definition.id)
                        : [...currentFeatured, item.definition.id].slice(0, 4);
                      void profiles.updateFeaturedBadges(next);
                      onNotify('Updated featured badges');
                    }}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                      item.featured
                        ? 'bg-[#1F5EFF] text-white'
                        : 'border border-white/[0.14] text-white/60'
                    }`}
                  >
                    {item.featured ? 'Featured' : 'Pin'}
                  </button>
                )}
              </div>
              <p className="mt-2 text-[11.5px] text-white/55">{item.definition.description}</p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#3462FF]" style={{ width: `${item.percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Testimonials Moderation Queue */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
        <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <Sparkles className="h-4 w-4 text-[#6B97FF]" />
          Testimonials & Recommendations Moderation
        </h4>
        {bundle.testimonials.length === 0 ? (
          <p className="text-[13px] text-white/50">No testimonials received yet.</p>
        ) : (
          <div className="space-y-2.5">
            {bundle.testimonials.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.1] bg-black/50 p-3.5">
                <div className="max-w-2xl">
                  <div className="text-[13px] text-white">“{t.text}”</div>
                  <div className="mt-1 font-mono text-[11px] text-white/55">
                    — {t.authorName} (@{t.authorUsername}) · {t.relationship} · Status:{' '}
                    <span className="text-[#6B97FF]">{t.status}</span>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void profiles.moderateTestimonial(t.id, 'approved')}
                    className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11.5px] text-emerald-300"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void profiles.moderateTestimonial(t.id, 'hidden')}
                    className="rounded-md border border-white/[0.14] px-2.5 py-1 text-[11.5px] text-white/70"
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    onClick={() => void profiles.deleteTestimonial(t.id)}
                    className="rounded-md border border-red-500/30 px-2.5 py-1 text-[11.5px] text-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Messages & Collaboration Invites */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
          <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <Mail className="h-4 w-4 text-[#6B97FF]" />
            Direct Message Threads ({bundle.threads.length})
          </h4>
          {bundle.threads.length === 0 ? (
            <p className="text-[13px] text-white/50">No conversations yet.</p>
          ) : (
            bundle.threads.map((thr) => {
              const other = thr.participants.find((p) => p.userId !== bundle.core.userId) ?? thr.participants[0];
              const msgs = bundle.messagesByThread[thr.id] ?? [];
              return (
                <div key={thr.id} className="space-y-2 rounded-lg border border-white/[0.1] bg-black/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onSelectUsername(other.username)}
                      className="text-[13.5px] font-semibold text-white hover:underline"
                    >
                      {other.displayName} (@{other.username})
                    </button>
                    <span className="font-mono text-[10.5px] text-white/45">
                      {msgs.length} messages
                    </span>
                  </div>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto border-y border-white/[0.08] py-2">
                    {msgs.map((m) => (
                      <div key={m.id} className="text-[12px]">
                        <span className="font-medium text-[#9BB8FF]">{m.senderName}: </span>
                        <span className="text-white/80">{m.body}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={replyText[thr.id] ?? ''}
                      onChange={(e) => setReplyText((p) => ({ ...p, [thr.id]: e.target.value }))}
                      placeholder="Reply…"
                      className="h-8 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const txt = (replyText[thr.id] ?? '').trim();
                        if (!txt) return;
                        await profiles.sendDirectMessage(other.username, { body: txt, kind: 'message' });
                        setReplyText((p) => ({ ...p, [thr.id]: '' }));
                        onNotify('Reply sent');
                      }}
                      className="h-8 rounded-lg bg-[#1F5EFF] px-3 text-[12px] font-semibold text-white"
                    >
                      Send
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
          <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <Users className="h-4 w-4 text-[#6B97FF]" />
            Network & Collaboration Invites
          </h4>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-white/[0.1] bg-black/50 p-2.5">
              <div className="font-mono text-[18px] font-semibold text-white">{bundle.followers.length}</div>
              <div className="text-[11px] text-white/50">Followers</div>
            </div>
            <div className="rounded-lg border border-white/[0.1] bg-black/50 p-2.5">
              <div className="font-mono text-[18px] font-semibold text-white">{bundle.following.length}</div>
              <div className="text-[11px] text-white/50">Following</div>
            </div>
            <div className="rounded-lg border border-white/[0.1] bg-black/50 p-2.5">
              <div className="font-mono text-[18px] font-semibold text-white">{bundle.mutuals.length}</div>
              <div className="text-[11px] text-white/50">Mutuals</div>
            </div>
          </div>

          {bundle.collaborationInvites.map((inv) => (
            <div key={inv.id} className="rounded-lg border border-white/[0.1] bg-black/50 p-3 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{inv.projectTitle}</span>
                <span className="font-mono text-[10.5px] text-[#6B97FF]">{inv.status}</span>
              </div>
              <div className="mt-1 text-white/60">
                From @{inv.fromUsername} · Role: {inv.roleProposed}
              </div>
              <p className="mt-1 text-white/75">{inv.message}</p>
              {inv.toUserId === bundle.core.userId && inv.status === 'pending' && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void profiles.respondCollabInvite(inv.id, 'accepted')}
                    className="rounded bg-[#1F5EFF] px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void profiles.respondCollabInvite(inv.id, 'declined')}
                    className="rounded border border-white/[0.14] px-2.5 py-1 text-[11px] text-white/70"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Activity Visibility Controls */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
        <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <UserCheck className="h-4 w-4 text-[#6B97FF]" />
          Activity Log Privacy (Public vs. Private)
        </h4>
        <div className="space-y-2">
          {bundle.activity.slice(0, 12).map((act) => (
            <div key={act.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2">
              <div>
                <div className="text-[13px] font-medium text-white">{act.title}</div>
                <div className="text-[11.5px] text-white/50">{act.description}</div>
              </div>
              <button
                type="button"
                onClick={() => void profiles.toggleActivityPublic(act.id, !act.isPublic)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] ${
                  act.isPublic
                    ? 'border-emerald-500/35 text-emerald-300'
                    : 'border-white/[0.14] text-white/55'
                }`}
              >
                {act.isPublic ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {act.isPublic ? 'Public' : 'Private'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AnalyticsTab({
  bundle,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const analytics = bundle.analytics;
  const series = analytics.seriesByPeriod[period];
  const maxVal = Math.max(1, ...series.map((s) => s.views));

  const togglePublicStat = async (key: keyof typeof analytics.publicStatsConfig) => {
    const next = {
      ...analytics.publicStatsConfig,
      [key]: !analytics.publicStatsConfig[key],
    };
    const res = await profiles.updatePrivacyAndStats({ publicStatsConfig: next });
    if (res.ok) onNotify('Updated public statistics visibility');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Recorded Profile Views', value: analytics.totalProfileViews },
          { label: 'Unique Visitors', value: analytics.uniqueVisitors },
          { label: 'Followers', value: analytics.followersCount },
          { label: 'Collection Saves', value: analytics.collectionSaves },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-white/[0.14] bg-[#07090F] p-4">
            <div className="font-mono text-[22px] font-semibold tabular-nums text-white">
              {kpi.value.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[12px] text-white/55">{kpi.label}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="flex items-center gap-2 text-[15px] font-semibold text-white">
              <BarChart3 className="h-4 w-4 text-[#6B97FF]" />
              Real Traffic Breakdown (Zero Simulated Data)
            </h4>
            <p className="text-[12px] text-white/50">
              Counts only genuine recorded visits to /@{bundle.core.username}.
            </p>
          </div>
          <div className="flex rounded-lg border border-white/[0.14] bg-black p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-md px-2.5 py-1 text-[12px] capitalize ${
                  period === p ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="flex h-40 items-end gap-2 pt-4">
          {series.map((pt) => (
            <div key={pt.label} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="font-mono text-[10.5px] text-white/55">{pt.views}</div>
              <div className="flex w-full flex-1 items-end rounded-t-md bg-white/[0.04]">
                <div
                  className="w-full rounded-t-md bg-[#3462FF] transition-all"
                  style={{ height: `${Math.max(4, Math.round((pt.views / maxVal) * 100))}%` }}
                />
              </div>
              <div className="font-mono text-[10.5px] text-white/50">{pt.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-2.5">
          <h4 className="text-[14px] font-semibold text-white">Traffic Sources & Privacy-Safe Geography</h4>
          {analytics.trafficSources.length === 0 ? (
            <p className="text-[12.5px] text-white/50">No traffic source events recorded yet.</p>
          ) : (
            analytics.trafficSources.map((src) => (
              <div key={src.source} className="flex items-center justify-between text-[13px]">
                <span className="text-white/80">{src.source}</span>
                <span className="font-mono text-[#6B97FF]">{src.count}</span>
              </div>
            ))
          )}
          <div className="border-t border-white/[0.1] pt-2.5">
            {analytics.geographicSummary.map((geo) => (
              <div key={geo.region} className="flex items-center justify-between text-[12.5px]">
                <span className="text-white/65">{geo.region}</span>
                <span className="font-mono text-white/85">{geo.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-2.5">
          <h4 className="text-[14px] font-semibold text-white">Public Profile Stat Controls</h4>
          <p className="text-[12px] text-white/50">Choose which metrics visitors can see on your public profile.</p>
          {(
            [
              ['showProfileViews', 'Show Profile Views'],
              ['showUniqueVisitors', 'Show Unique Visitors'],
              ['showFollowers', 'Show Followers Count'],
              ['showProjectCount', 'Show Portfolio Project Count'],
              ['showPublicationsCount', 'Show Publications Count'],
              ['showTotalDownloads', 'Show Publication Downloads'],
              ['showCollectionSaves', 'Show Collection Saves'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[13px] text-white/85"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={analytics.publicStatsConfig[key]}
                onChange={() => void togglePublicStat(key)}
                className="pendiv-clay-checkbox-input"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PrivacyAndIntegrationsTab({
  bundle,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [privacy, setPrivacy] = useState(bundle.privacy);
  const [integrations, setIntegrations] = useState(bundle.integrations);
  const [newPlatform, setNewPlatform] = useState<ExternalPlatform>('linkedin');
  const [newUrl, setNewUrl] = useState('');
  const [newHandle, setNewHandle] = useState('');

  const savePrivacy = async () => {
    const res = await profiles.updatePrivacyAndStats({ privacy });
    onNotify(res.ok ? 'Saved privacy, SEO & custom domain settings' : res.error || 'Failed');
  };

  const saveIntegrations = async (nextList = integrations) => {
    await profiles.updateIntegrations(nextList);
    onNotify('Updated external integrations');
  };

  const handleExportFullData = () => {
    window.open('/api/profiles/me/export', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.14] bg-[#080A10] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <Shield className="h-4 w-4 text-[#6B97FF]" />
            Server-Enforced Privacy, SEO & Security
          </h3>
          <p className="text-[12.5px] text-white/55">
            Every rule here is validated and enforced on the Pendiv server before profile data is returned.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportFullData}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.16] px-3 text-[12.5px] text-white hover:bg-white/[0.06]"
          >
            <Download className="h-3.5 w-3.5" /> Export Full Data
          </button>
          <button
            type="button"
            onClick={savePrivacy}
            className="btn-intec h-9 rounded-lg px-4 text-[12.5px] font-semibold text-white"
          >
            Save Privacy Settings
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
          <h4 className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Lock className="h-4 w-4 text-[#6B97FF]" />
            Visibility & Permissions
          </h4>
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-white/80">Profile Visibility</span>
            <select
              value={privacy.profileVisibility}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  profileVisibility: e.target.value as 'public' | 'private',
                }))
              }
              className="h-8 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12.5px] text-white"
            >
              <option value="public">Public (/@{bundle.core.username})</option>
              <option value="private">Private (Owner only)</option>
            </select>
          </div>

          {(
            [
              ['showProjects', 'Show Portfolio Projects'],
              ['showCollections', 'Show Public Collections'],
              ['showActivity', 'Show Public Activity Stream'],
              ['showFollowersList', 'Show Followers List'],
              ['showFollowingList', 'Show Following List'],
              ['showStats', 'Show Profile Statistics'],
              ['requireTestimonialApproval', 'Require Approval Before Publishing Testimonials'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[12.5px] text-white/85"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(privacy[key])}
                onChange={(e) => setPrivacy((p) => ({ ...p, [key]: e.target.checked }))}
                className="pendiv-clay-checkbox-input"
              />
            </label>
          ))}

          {(
            [
              ['allowDirectMessages', 'Who can send direct messages'],
              ['allowEndorsements', 'Who can endorse skills'],
              ['allowTestimonials', 'Who can write recommendations'],
              ['allowMentions', 'Who can mention @username'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/75">{label}</span>
              <select
                value={privacy[key]}
                onChange={(e) =>
                  setPrivacy((p) => ({ ...p, [key]: e.target.value as PermissionScope }))
                }
                className="h-8 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
              >
                <option value="everyone">Everyone</option>
                <option value="followers">Followers only</option>
                <option value="none">No one</option>
              </select>
            </div>
          ))}
        </div>

        <div className="space-y-5">
          {/* SEO & Custom Domain */}
          <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
            <h4 className="flex items-center gap-2 text-[14px] font-semibold text-white">
              <Globe className="h-4 w-4 text-[#6B97FF]" />
              SEO Metadata & Custom Domain
            </h4>
            <div>
              <label className="text-[11px] text-white/55">Custom SEO Title</label>
              <input
                value={privacy.seo.customTitle}
                onChange={(e) =>
                  setPrivacy((p) => ({ ...p, seo: { ...p.seo, customTitle: e.target.value } }))
                }
                placeholder={`${bundle.core.displayName} — Pendiv Portfolio`}
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-white/55">Meta Description</label>
              <textarea
                rows={2}
                value={privacy.seo.metaDescription}
                onChange={(e) =>
                  setPrivacy((p) => ({ ...p, seo: { ...p.seo, metaDescription: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-white/[0.14] bg-black p-2.5 text-[12.5px] text-white"
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 text-[12.5px] text-white/85">
              <span>Allow search engine indexing & dynamic sitemap</span>
              <input
                type="checkbox"
                checked={privacy.seo.allowSearchIndexing}
                onChange={(e) =>
                  setPrivacy((p) => ({
                    ...p,
                    seo: { ...p.seo, allowSearchIndexing: e.target.checked },
                  }))
                }
                className="pendiv-clay-checkbox-input"
              />
            </label>
            <div>
              <label className="text-[11px] text-white/55">Custom Portfolio Domain (CNAME)</label>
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
                className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 font-mono text-[12.5px] text-white"
              />
              {privacy.customDomain.domain && (
                <div className="mt-1.5 font-mono text-[11px] text-[#9BB8FF]">
                  TXT Record: {privacy.customDomain.dnsTxtRecord}
                </div>
              )}
            </div>
          </div>

          {/* Activity Category Toggles */}
          <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-2.5">
            <h4 className="text-[14px] font-semibold text-white">Public Activity Categories</h4>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(privacy.activeActivityCategories) as ActivityCategory[]).map((cat) => (
                <label
                  key={cat}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-[12px] capitalize text-white/80"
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
                    className="pendiv-clay-checkbox-input"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* External Integrations Manager */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-3">
        <h4 className="flex items-center gap-2 text-[14px] font-semibold text-white">
          <Link2 className="h-4 w-4 text-[#6B97FF]" />
          External Integrations & Verified Links
        </h4>
        <div className="flex flex-wrap gap-2">
          <select
            value={newPlatform}
            onChange={(e) => setNewPlatform(e.target.value as ExternalPlatform)}
            className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          >
            {['github', 'gitlab', 'linkedin', 'x', 'behance', 'dribbble', 'figma', 'youtube', 'website', 'custom'].map(
              (p) => (
                <option key={p} value={p}>{p}</option>
              )
            )}
          </select>
          <input
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder="Handle or label"
            className="h-9 min-w-[160px] flex-1 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          />
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://..."
            className="h-9 min-w-[220px] flex-1 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newUrl.trim()) return;
              const next = [
                ...integrations,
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
              setIntegrations(next);
              setNewHandle('');
              setNewUrl('');
              void saveIntegrations(next);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1F5EFF] px-3 text-[12.5px] font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Link
          </button>
        </div>

        <div className="space-y-2">
          {integrations.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2">
              <div>
                <span className="text-[13px] font-medium text-white">{item.label}</span>
                <span className="ml-2 font-mono text-[11.5px] text-white/50">{item.handle}</span>
                <div className="font-mono text-[11px] text-[#6B97FF]">{item.url}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = integrations.map((x) =>
                      x.id === item.id ? { ...x, visible: !x.visible } : x
                    );
                    setIntegrations(next);
                    void saveIntegrations(next);
                  }}
                  className="rounded border border-white/[0.14] px-2.5 py-1 text-[11.5px] text-white/75"
                >
                  {item.visible ? <Check className="inline h-3 w-3 mr-1 text-emerald-400" /> : null}
                  {item.visible ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = integrations.filter((x) => x.id !== item.id);
                    setIntegrations(next);
                    void saveIntegrations(next);
                  }}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Blocked & Restricted Users */}
      <div className="rounded-xl border border-white/[0.14] bg-[#07090F] p-5 space-y-2.5">
        <h4 className="text-[14px] font-semibold text-white">Blocked & Restricted Accounts</h4>
        {bundle.blockedUsers.length === 0 ? (
          <p className="text-[12.5px] text-white/50">No blocked or restricted accounts.</p>
        ) : (
          bundle.blockedUsers.map((b) => (
            <div key={b.userId} className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2 text-[13px]">
              <span className="text-white">
                {b.displayName} (@{b.username}) —{' '}
                <span className="font-mono text-[11px] text-amber-300">
                  {b.restrictedOnly ? 'Restricted' : 'Blocked'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void profiles.unblockUser(b.userId)}
                className="rounded border border-white/[0.14] px-2.5 py-1 text-[11.5px] text-white/75 hover:text-white"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
