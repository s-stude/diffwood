I would position **GitView as a lightweight, read-only Git repository explorer**, rather than a full-featured Git client. Its primary purpose is navigating branches, exploring commit history, and inspecting code changes with as little friction as possible.

The attached screenshot is a good functional reference, but we can significantly simplify the interface.

## **1. Project name**

Unfortunately, **GitView is already taken** by several projects with similar functionality.

| Existing project                                                                         | Description                              |
| ---------------------------------------------------------------------------------------- | ---------------------------------------- |
| [tamnd/gitview](https://github.com/tamnd/gitview?utm_source=chatgpt.com)                 | Read-only Git repository browser         |
| [nicopernas/gitview](https://github.com/nicopernas/gitview?utm_source=chatgpt.com)       | Native macOS Git history and diff viewer |
| [GitViewer](https://apps.apple.com/us/app/gitviewer/id1622656471?utm_source=chatgpt.com) | Git client for macOS and iOS             |

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+2

We can keep **GitView** as an internal codename for now and choose a distinct name before public distribution.

## **2. Application screens and navigation**

I would build the application around three primary views:

| View    | Purpose                               |
| ------- | ------------------------------------- |
| Welcome | Select a repository                   |
| History | Browse branches and commits           |
| Commit  | Inspect changed files and their diffs |

History and Commit views live inside tabs, similar to an IDE.

### **Screen A — First launch**

No repository selected. No sidebar, tabs or unnecessary controls.

Clicking **Choose folder** opens the native macOS directory selection dialog, supported by the Tauri v2 dialog plugin.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://v2.tauri.app\&sz=32)

Tauri



The application validates that the selected directory belongs to a Git repository. If it doesn't, show an error and allow the user to select another directory.

### **Screen B — Repository loaded**

The main application layout consists of four elements:

- Top navbar with repository selector.
- Tab bar.
- Context-dependent left sidebar.
- Main content area with an optional right-hand drawer.

### **Screen C — Repository dropdown**

The repository selector is always accessible, regardless of which tab is currently active.

Proposed behavior:

- Remember the last 10 opened repositories.
- Persist recent directories across application restarts.
- Reopen the last repository automatically on subsequent launches.
- Maintain one active repository per window.
- Reset repository-specific tabs when switching repositories in the MVP.

## **3. History tab**

The History tab is the default tab. It is permanent and cannot be closed.

### **Left sidebar — Branch explorer**

```
BRANCHES
  Search branches...

⌄ Local
  ⑂ main
  ⑂ qa                    ●
  ⌄ feat
    ⑂ ai-research
    ⑂ dsl-bdd
  ⌄ backup
    ⑂ dsl-bdd-before-swap

⌄ Remote
  ⌄ origin
    ⑂ main
    ⑂ qa
    ⌄ feat
      ⑂ ai-research
```

Branch names containing `/` are automatically organized into collapsible folders.

**Important:** selecting a branch for browsing must not check out that branch or modify the working directory. The currently checked-out branch has a separate indicator.

### **Main area — Commit history**

The commit list contains the following columns:

| Column  | Description                    |
| ------- | ------------------------------ |
| Graph   | Commit and merge relationships |
| Message | Commit subject                 |
| Refs    | Branch and tag labels          |
| Author  | Commit author                  |
| Date    | Commit date                    |
| Hash    | Short commit SHA               |

Selecting a branch displays the commits reachable from that branch, including inherited history. It does not display only commits introduced by that branch.

## **4. Selecting a commit**

A single click selects the commit and opens a right-hand drawer.

The drawer displays:

- Full commit message.
- Commit hash with a copy action.
- Author and timestamp.
- Number of changed files.
- Added and deleted line counts.
- Changed files organized into a directory tree.

File status indicators:

**A**

Added

**M**

Modified

**D**

Deleted

**R**

Renamed

The drawer is resizable and can be dismissed.

## **5. Commit tab**

There are two ways to open a Commit tab:

| User action                             | Result                                            |
| --------------------------------------- | ------------------------------------------------- |
| Double-click a commit                   | Open Commit tab and select the first changed file |
| Double-click a file in the right drawer | Open Commit tab with that specific file selected  |

Both actions lead to the same type of tab.

When a Commit tab becomes active, the left sidebar changes from the branch explorer to the changed files explorer.

### **Commit tab behavior**

Each commit gets its own tab, identified internally by its full SHA and repository.

Clicking a file changes the diff in the main area. There is no need to open additional tabs for individual files.

If a tab for the selected commit already exists, activate it instead of creating a duplicate.

The diff viewer supports side-by-side and inline modes, syntax highlighting, synchronized scrolling, line numbers, and navigation between changes.

For merge commits, I suggest comparing against the first parent by default, with a parent selector available when necessary.

## **6. Interactive navigation prototype**

Try the proposed navigation below. You can select branches, click commits, open multiple commit tabs, select changed files and switch back to History.

\~/projects/my-project

History

BRANCHESLocalmainqafeat/ai-researchfeat/dsl-bdd

Remoteorigin/mainorigin/qa

#### **qa**

4 commits

Update project validation7fe3508Merge upstream changes5c894b7Add dependency resolverb128370Initial implementation6c98b9a

COMMIT FILES

Update project validation

Msrc/project.jsMsrc/validator.jsMtests/project.test.jsOpen commit tab

Interactive mockup using sample data. It substitutes click actions for double-clicks and places commit details below the history to fit the chat width. It does not access your filesystem.

## **7. Navigation architecture**

The important architectural decision is that **the active tab determines the sidebar contents and main view**.

**Application shell**

Repository selector + tab manager

**History tab**

Left sidebar

Branch explorer

Main area

Commit history

Right drawer

Commit details

**Commit tab**

Left sidebar

Changed files

Main area

File diff

Right drawer

Not displayed

Switching back to History should restore the previously selected branch, commit, drawer state and scroll position.

## **8. Frontend component structure**

```
src/
├── app/
│   ├── App.jsx
│   ├── AppShell.jsx
│   └── AppStore.js
├── components/
│   ├── RepositorySelector.jsx
│   ├── TabBar.jsx
│   ├── ResizablePanel.jsx
│   └── FileTree.jsx
├── views/
│   ├── welcome/
│   │   └── WelcomeView.jsx
│   ├── history/
│   │   ├── HistoryView.jsx
│   │   ├── BranchExplorer.jsx
│   │   ├── CommitList.jsx
│   │   ├── CommitGraph.jsx
│   │   └── CommitDrawer.jsx
│   └── commit/
│       ├── CommitView.jsx
│       ├── ChangedFiles.jsx
│       └── DiffViewer.jsx
├── services/
│   ├── git.js
│   └── repository.js
└── styles/
    └── app.css
```

## **9. Tauri backend API**

The Rust backend can remain very small.

| Command                   | Responsibility                                     |
| ------------------------- | -------------------------------------------------- |
| `open_repository`         | Validate directory and resolve repository root     |
| `get_repository_info`     | Current branch and repository metadata             |
| `get_branches`            | Local and remote-tracking branches                 |
| `get_commits`             | Paginated branch history with parent relationships |
| `get_commit_details`      | Commit metadata and changed files                  |
| `get_file_diff`           | Original and modified file contents                |
| `get_recent_repositories` | Previously opened directories                      |
| `refresh_repository`      | Reload local repository state                      |

All Git operations are read-only. Remote-tracking branches reflect the locally available references from the last Git fetch.

## **10. Technology stack**

| Technology       | Purpose                   |
| ---------------- | ------------------------- |
| Tauri v2         | Desktop application       |
| React            | UI                        |
| JavaScript       | Frontend language         |
| Vite             | Build system              |
| Tailwind CSS     | Styling                   |
| Zustand          | Application and tab state |
| Monaco Editor    | Diff visualization        |
| Lucide           | Icons                     |
| TanStack Virtual | Large commit lists        |
| Custom SVG       | Commit graph              |
| Tauri Dialog     | Native folder selection   |
| Tauri Store      | Persistent preferences    |
| Rust + Git CLI   | Git operations            |

## **11. UI design principles**

I would use a minimal, macOS-inspired interface with some IDE design conventions.

| Element            | Design                         |
| ------------------ | ------------------------------ |
| Background         | White and subtle neutral gray  |
| UI font            | System font (SF Pro on macOS)  |
| Code font          | JetBrains Mono                 |
| UI text            | 13px                           |
| Commit row height  | 28px                           |
| Sidebar width      | 240px, resizable               |
| Right drawer width | 320px, resizable               |
| Borders            | Thin, subtle separators        |
| Selected items     | Pale blue or neutral selection |
| Icons              | Small, outlined                |
| Theme              | Light initially                |

No cards, dashboards, decorative elements, large headings, excessive padding or nested containers.

## **12. MVP scope**

### **MVP feature checklist**

0 / 22

Repository management

Native directory selector

Repository validation

Recent repositories

Repository switching

Branch exploration

Local and remote branches

Hierarchical branch tree

Branch search

Current branch indicator

Commit history

Commit table

Commit graph

Paginated history

Commit details drawer

Changed files tree

Commit inspection

Multiple commit tabs

Side-by-side diff

Inline diff

Syntax highlighting

Preserve tab state

Desktop experience

Resizable panels

Keyboard shortcuts

Persistent preferences

macOS .app and .dmg packaging

**Out of scope for MVP:** committing, staging, pushing, pulling, rebasing, merging, checking out branches, conflict resolution, authentication and GitHub/GitLab integrations.

These restrictions substantially simplify the project.

One unresolved detail: your last requirement, **6.1**, ends with "once I double click on". For now, I have assumed that clicking files inside a Commit tab replaces the currently displayed diff without opening another tab.

The core product concept is simple: **a tab-based, read-only Git explorer with three screens and two types of tabs.** Everything else can be introduced incrementally.