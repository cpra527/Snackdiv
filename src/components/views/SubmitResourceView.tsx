import { useState } from 'react';
import type {
  FrameworkOption,
  LanguageOption,
  LicenseOption,
  ResourceCategory,
  StylingOption,
  SubmitResourceInput,
  TierOption,
} from '../../types/library';
import { validateSubmission } from '../../utils/libraryLogic';

interface SubmitResourceViewProps {
  onSubmit: (input: SubmitResourceInput) => void;
}

export function SubmitResourceView({ onSubmit }: SubmitResourceViewProps) {
  const [form, setForm] = useState<SubmitResourceInput>({
    title: '',
    category: 'components',
    subcategory: '',
    description: '',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    tagsRaw: '',
    code: '',
    price: 29,
    currency: 'USD',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof SubmitResourceInput, string>>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateSubmission(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    onSubmit(form);
    setForm({
      title: '',
      category: 'components',
      subcategory: '',
      description: '',
      framework: 'React',
      language: 'TypeScript',
      styling: 'Tailwind CSS',
      license: 'MIT',
      tier: 'Free',
      tagsRaw: '',
      code: '',
      price: 29,
      currency: 'USD',
    });
    setErrors({});
  };

  const inputCls =
    'h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:border-[#3462FF]/60 focus:outline-none';

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
          Submit Resource
        </h1>
        <p className="mt-1 text-[13.5px] text-white/60">
          Publish a component, pattern, block, template, or icon set directly into your local Snackdiv catalog. Remote INTEC moderation sync requires a future backend connection.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sub-title" className="mb-1.5 block text-[12px] font-medium text-white/75">
              Resource Title
            </label>
            <input
              id="sub-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Status Pill Banner"
              className={inputCls}
            />
            {errors.title && <p className="mt-1 text-[12px] text-red-400">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="sub-subcat" className="mb-1.5 block text-[12px] font-medium text-white/75">
              Subcategory
            </label>
            <input
              id="sub-subcat"
              value={form.subcategory}
              onChange={(e) => setForm((f) => ({ ...f, subcategory: e.target.value }))}
              placeholder="e.g. Notifications"
              className={inputCls}
            />
            {errors.subcategory && (
              <p className="mt-1 text-[12px] text-red-400">{errors.subcategory}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Category</span>
            <select
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value as ResourceCategory }))
              }
              className={inputCls}
            >
              <option value="components">Components</option>
              <option value="patterns">Patterns</option>
              <option value="blocks">Blocks &amp; Sections</option>
              <option value="templates">Templates</option>
              <option value="icons">Icons &amp; Illustrations</option>
            </select>
          </label>

          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Framework</span>
            <select
              value={form.framework}
              onChange={(e) =>
                setForm((f) => ({ ...f, framework: e.target.value as FrameworkOption }))
              }
              className={inputCls}
            >
              <option value="React">React</option>
              <option value="Next.js">Next.js</option>
              <option value="Vue">Vue</option>
              <option value="HTML/CSS">HTML/CSS</option>
              <option value="SVG">SVG</option>
            </select>
          </label>

          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Language</span>
            <select
              value={form.language}
              onChange={(e) =>
                setForm((f) => ({ ...f, language: e.target.value as LanguageOption }))
              }
              className={inputCls}
            >
              <option value="TypeScript">TypeScript</option>
              <option value="JavaScript">JavaScript</option>
              <option value="HTML">HTML</option>
              <option value="SVG">SVG</option>
            </select>
          </label>

          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Styling</span>
            <select
              value={form.styling}
              onChange={(e) =>
                setForm((f) => ({ ...f, styling: e.target.value as StylingOption }))
              }
              className={inputCls}
            >
              <option value="Tailwind CSS">Tailwind CSS</option>
              <option value="CSS Variables">CSS Variables</option>
              <option value="CSS Modules">CSS Modules</option>
            </select>
          </label>

          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">License</span>
            <select
              value={form.license}
              onChange={(e) =>
                setForm((f) => ({ ...f, license: e.target.value as LicenseOption }))
              }
              className={inputCls}
            >
              <option value="MIT">MIT</option>
              <option value="Apache-2.0">Apache-2.0</option>
              <option value="INTEC Pro">INTEC Pro</option>
            </select>
          </label>

          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Access Tier</span>
            <select
              value={form.tier}
              onChange={(e) =>
                setForm((f) => ({ ...f, tier: e.target.value as TierOption }))
              }
              className={inputCls}
            >
              <option value="Free">Free</option>
              <option value="Premium">Premium</option>
            </select>
          </label>
        </div>

        {form.tier === 'Premium' && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#3462FF]/35 bg-[#060914] p-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-[12px] text-[#93B8FF]">
              <span className="block">Price ({form.currency || 'USD'})</span>
              <input
                type="number"
                min={1}
                step="0.01"
                value={form.price ?? 29}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    price: Math.max(1, Number(e.target.value) || 29),
                  }))
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1.5 text-[12px] text-white/75">
              <span className="block">Currency</span>
              <select
                value={form.currency ?? 'USD'}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                className={inputCls}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </label>
          </div>
        )}

        <div>
          <label htmlFor="sub-desc" className="mb-1.5 block text-[12px] font-medium text-white/75">
            Description
          </label>
          <input
            id="sub-desc"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Describe where and why teams should use this resource"
            className={inputCls}
          />
          {errors.description && (
            <p className="mt-1 text-[12px] text-red-400">{errors.description}</p>
          )}
        </div>

        <div>
          <label htmlFor="sub-tags" className="mb-1.5 block text-[12px] font-medium text-white/75">
            Tags (comma-separated)
          </label>
          <input
            id="sub-tags"
            value={form.tagsRaw}
            onChange={(e) => setForm((f) => ({ ...f, tagsRaw: e.target.value }))}
            placeholder="dashboard, banner, dark-mode"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="sub-code" className="mb-1.5 block text-[12px] font-medium text-white/75">
            Source Code
          </label>
          <textarea
            id="sub-code"
            rows={7}
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            placeholder="export function StatusBanner() { return <div className='p-4'>Ready</div>; }"
            className="w-full rounded-lg border border-white/[0.18] bg-[#000000] p-3 font-mono text-[12.5px] text-white placeholder-white/40 focus:border-[#3462FF]/60 focus:outline-none"
          />
          {errors.code && <p className="mt-1 text-[12px] text-red-400">{errors.code}</p>}
        </div>

        <div className="flex justify-end border-t border-white/[0.14] pt-4">
          <button
            type="submit"
            className="btn-intec rounded-lg px-5 py-2 text-[13px] font-medium text-white"
          >
            Publish to Library
          </button>
        </div>
      </form>
    </div>
  );
}
