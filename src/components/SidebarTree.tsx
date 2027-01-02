import {
  Folder,
  FolderClosed,
  PanelLeftClose,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type { FolderNode, SidebarTab, TagCount } from '../types/snackdiv';

interface SidebarTreeProps {
  folders: FolderNode[];
  folderCounts: Record<string, number>;
  tagCounts: TagCount[];
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenAddModal: () => void;
  onCollapseSidebar: () => void;
  className?: string;
}

export function SidebarTree({
  folders,
  folderCounts,
  tagCounts,
  activeTab,
  onTabChange,
  selectedFolderId,
  onSelectFolder,
  selectedTag,
  onSelectTag,
  searchQuery,
  onSearchChange,
  onOpenAddModal,
  onCollapseSidebar,
  className = '',
}: SidebarTreeProps) {
  const rootFolders = folders.filter((f) => f.parentId === null);

  const getChildren = (parentId: string) =>
    folders.filter((f) => f.parentId === parentId);

  const renderFolderRow = (
    folder: FolderNode,
    depth: number,
    isLastChild: boolean,
    hasChildren: boolean
  ) => {
    const isSelected = selectedFolderId === folder.id && !selectedTag;
    const count = folderCounts[folder.id] ?? 0;
    const isLeaf = !hasChildren;

    return (
      <button
        key={folder.id}
        type="button"
        onClick={() => onSelectFolder(folder.id)}
        aria-current={isSelected ? 'true' : undefined}
        className={`group relative flex w-full items-center justify-between rounded-lg py-[7px] pr-2 text-left text-[13.5px] transition-colors ${
          isSelected
            ? 'bg-[#B5FF00] font-medium text-[#000000]'
            : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
        }`}
        style={{ paddingLeft: depth === 0 ? '10px' : `${10 + depth * 22}px` }}
      >
        {/* Crisp thin tree connector guides */}
        {depth > 0 && (
          <>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute w-px bg-[#242424] ${
                isLastChild ? 'top-0 h-1/2' : 'inset-y-0'
              }`}
              style={{ left: `${10 + (depth - 1) * 22 + 8}px` }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-px w-[11px] bg-[#242424]"
              style={{ left: `${10 + (depth - 1) * 22 + 8}px` }}
            />
          </>
        )}

        <span className="flex min-w-0 items-center gap-2.5">
          {isLeaf ? (
            <FolderClosed
              className={`h-[15px] w-[15px] shrink-0 ${
                isSelected ? 'text-[#000000]' : 'text-[#BDBDBD] group-hover:text-[#FFFFFF]'
              }`}
              strokeWidth={1.6}
            />
          ) : (
            <Folder
              className={`h-[15px] w-[15px] shrink-0 ${
                isSelected
                  ? 'fill-[#000000] text-[#000000]'
                  : 'fill-[#383838] text-[#BDBDBD] group-hover:fill-[#BDBDBD] group-hover:text-[#FFFFFF]'
              }`}
              strokeWidth={1.5}
            />
          )}
          <span className="truncate">{folder.name}</span>
        </span>

        <span
          className={`ml-2 inline-flex min-w-[24px] shrink-0 items-center justify-center rounded-md px-1.5 py-[1px] text-[12px] font-medium tabular-nums transition-colors ${
            isSelected
              ? 'bg-[#000000] text-[#FFFFFF]'
              : 'bg-[#242424] text-[#BDBDBD] group-hover:bg-[#383838] group-hover:text-[#FFFFFF]'
          }`}
        >
          {count}
        </span>
      </button>
    );
  };

  const renderBranch = (folder: FolderNode, depth: number, isLastChild: boolean) => {
    const children = getChildren(folder.id);
    const hasChildren = children.length > 0;
    return (
      <div key={folder.id} className="relative">
        {renderFolderRow(folder, depth, isLastChild, hasChildren)}
        {hasChildren && (
          <div className="relative">
            {children.map((child, idx) => (
              <div key={child.id} className="relative">
                {/* Vertical guide continuing past sibling branches */}
                {depth > 0 && !isLastChild && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-px bg-[#242424]"
                    style={{ left: `${10 + (depth - 1) * 22 + 8}px` }}
                  />
                )}
                {renderBranch(child, depth + 1, idx === children.length - 1)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Workspace explorer"
      className={`flex w-[264px] shrink-0 flex-col bg-[#151515] ${className}`}
    >
      {/* Top sidebar title row */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <span className="truncate text-[14.5px] font-medium tracking-[-0.01em] text-[#FFFFFF]">
          Tressle Admin
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenAddModal}
            aria-label="Add new file"
            title="Add new file"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF]"
          >
            <Plus className="h-[17px] w-[17px]" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onCollapseSidebar}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF]"
          >
            <PanelLeftClose className="h-[16px] w-[16px]" strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* Live Search Row */}
      <div className="px-3 py-1.5">
        <div className="relative flex items-center rounded-lg bg-[#242424]">
          <Search
            className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#BDBDBD]"
            strokeWidth={1.7}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search"
            aria-label="Search files, authors, or tags"
            className="h-8 w-full rounded-lg bg-transparent pl-8 pr-7 text-[13.5px] text-[#FFFFFF] placeholder-[#BDBDBD]/70 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded text-[#BDBDBD] hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Segmented Toggle: Folders | Tags */}
      <div className="px-3 pb-2.5 pt-2.5">
        <div
          role="tablist"
          aria-label="Browse mode"
          className="grid grid-cols-2 rounded-[10px] bg-[#000000] p-[3px]"
        >
          {(['folders', 'tags'] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab)}
                className={`rounded-[7px] py-[5px] text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#242424] text-[#FFFFFF]'
                    : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                }`}
              >
                {tab === 'folders' ? 'Folders' : 'Tags'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable tree or tags list */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-6 pt-1">
        {activeTab === 'folders' ? (
          <div className="space-y-2.5" role="tree" aria-label="Folder hierarchy">
            {rootFolders.map((root, idx) => (
              <div key={root.id} className="space-y-0.5">
                {renderBranch(root, 0, idx === rootFolders.length - 1)}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-0.5" aria-label="Filter by tag">
            {selectedTag && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="mb-2 flex w-full items-center justify-between rounded-lg bg-[#242424] px-2.5 py-1.5 text-[12.5px] text-[#FFFFFF] hover:bg-[#383838]"
              >
                <span>Clear tag filter</span>
                <X className="h-3.5 w-3.5 text-[#BDBDBD]" />
              </button>
            )}
            {tagCounts.map(({ tag, count }) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(active ? null : tag)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-[7px] text-[13.5px] transition-colors ${
                    active
                      ? 'bg-[#B5FF00] font-medium text-[#000000]'
                      : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Tag
                      className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#000000]' : 'text-[#BDBDBD]'}`}
                      strokeWidth={1.7}
                    />
                    <span className="truncate">{tag}</span>
                  </span>
                  <span
                    className={`ml-2 inline-flex min-w-[24px] items-center justify-center rounded-md px-1.5 py-[1px] text-[12px] font-medium tabular-nums ${
                      active ? 'bg-[#000000] text-[#FFFFFF]' : 'bg-[#242424] text-[#BDBDBD]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
