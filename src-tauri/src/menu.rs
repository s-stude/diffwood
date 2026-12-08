use tauri::menu::{AboutMetadata, IsMenuItem, Menu, MenuEvent, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, Runtime};

// The whole app menu is ours, so that ⌘W has exactly one owner, "Close Tab" (docs/plans/completed/m5b-tabs.md,
// Design → ⌘W). Tauri's default menu has a predefined Close Window on ⌘W in File and in Window, and a
// predefined item cannot take another accelerator. `Predefined` has no Close Window on purpose.

pub const CLOSE_TAB: &str = "close-tab";
pub const CLOSE_WINDOW: &str = "close-window";
// M6: the menu owns ⌘O, ⌘R and ⌘/ (docs/plans/m6-desktop.md, Design → Shortcuts); each item sends
// the event of the same name to the page.
pub const OPEN_REPOSITORY: &str = "open-repository";
pub const REFRESH: &str = "refresh";
pub const SHOW_SHORTCUTS: &str = "show-shortcuts";
pub const SHOW_NOTICES: &str = "show-notices";
pub const PAGE_EVENTS: &[&str] = &[CLOSE_TAB, OPEN_REPOSITORY, REFRESH, SHOW_SHORTCUTS, SHOW_NOTICES];

// CC BY 3.0 attribution of the app icon (docs/third-party-notices.md); the same text is in
// scripts/third-party-notices.mjs (a test compares them).
pub const ICON_ATTRIBUTION: &str = "App icon based on the Git Logo by Jason Long, licensed under CC BY 3.0 \
(https://creativecommons.org/licenses/by/3.0/). Changed: a fork symbol added, colors and shape adapted.";

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Predefined {
    About,
    Services,
    Hide,
    HideOthers,
    ShowAll,
    Quit,
    Undo,
    Redo,
    Cut,
    Copy,
    Paste,
    SelectAll,
    Fullscreen,
    Minimize,
    Zoom,
    Separator,
}

impl Predefined {
    // muda 0.22.2 `PredefinedMenuItemType::accelerator` on macOS, in our notation.
    pub fn accelerator(self) -> Option<&'static str> {
        match self {
            Predefined::Hide => Some("CmdOrCtrl+H"),
            Predefined::HideOthers => Some("CmdOrCtrl+Alt+H"),
            Predefined::Quit => Some("CmdOrCtrl+Q"),
            Predefined::Undo => Some("CmdOrCtrl+Z"),
            Predefined::Redo => Some("CmdOrCtrl+Shift+Z"),
            Predefined::Cut => Some("CmdOrCtrl+X"),
            Predefined::Copy => Some("CmdOrCtrl+C"),
            Predefined::Paste => Some("CmdOrCtrl+V"),
            Predefined::SelectAll => Some("CmdOrCtrl+A"),
            Predefined::Fullscreen => Some("Cmd+Ctrl+F"),
            Predefined::Minimize => Some("CmdOrCtrl+M"),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Item {
    Predefined(Predefined),
    Custom {
        id: &'static str,
        text: &'static str,
        accelerator: &'static str,
    },
    Plain {
        id: &'static str,
        text: &'static str,
    },
}

impl Item {
    pub fn accelerator(self) -> Option<&'static str> {
        match self {
            Item::Predefined(p) => p.accelerator(),
            Item::Custom { accelerator, .. } => Some(accelerator),
            Item::Plain { .. } => None,
        }
    }
}

pub struct SubmenuSpec {
    pub text: &'static str,
    pub items: Vec<Item>,
}

pub fn spec(app_name: &'static str) -> Vec<SubmenuSpec> {
    use Predefined::*;
    let p = Item::Predefined;
    vec![
        SubmenuSpec {
            text: app_name,
            items: vec![
                p(About),
                p(Separator),
                p(Services),
                p(Separator),
                p(Hide),
                p(HideOthers),
                p(ShowAll),
                p(Separator),
                p(Quit),
            ],
        },
        SubmenuSpec {
            text: "File",
            items: vec![
                Item::Custom {
                    id: OPEN_REPOSITORY,
                    text: "Open Repository…",
                    accelerator: "CmdOrCtrl+O",
                },
                p(Separator),
                Item::Custom {
                    id: CLOSE_TAB,
                    text: "Close Tab",
                    accelerator: "CmdOrCtrl+W",
                },
                Item::Custom {
                    id: CLOSE_WINDOW,
                    text: "Close Window",
                    accelerator: "CmdOrCtrl+Shift+W",
                },
            ],
        },
        SubmenuSpec {
            text: "Edit",
            items: vec![p(Undo), p(Redo), p(Separator), p(Cut), p(Copy), p(Paste), p(SelectAll)],
        },
        SubmenuSpec {
            text: "View",
            items: vec![
                Item::Custom {
                    id: REFRESH,
                    text: "Refresh",
                    accelerator: "CmdOrCtrl+R",
                },
                p(Separator),
                p(Fullscreen),
            ],
        },
        SubmenuSpec {
            text: "Window",
            items: vec![p(Minimize), p(Zoom)],
        },
        SubmenuSpec {
            text: "Help",
            items: vec![
                Item::Custom {
                    id: SHOW_SHORTCUTS,
                    text: "Keyboard Shortcuts",
                    accelerator: "CmdOrCtrl+/",
                },
                Item::Plain {
                    id: SHOW_NOTICES,
                    text: "Third-Party Notices",
                },
            ],
        },
    ]
}

fn build_item<R: Runtime>(app: &AppHandle<R>, item: Item) -> tauri::Result<Box<dyn IsMenuItem<R>>> {
    let h = app;
    Ok(match item {
        Item::Custom { id, text, accelerator } => Box::new(MenuItem::with_id(h, id, text, true, Some(accelerator))?),
        Item::Plain { id, text } => Box::new(MenuItem::with_id(h, id, text, true, None::<&str>)?),
        Item::Predefined(kind) => Box::new(match kind {
            Predefined::About => {
                let info = app.package_info();
                let metadata = about_metadata(&info.name, &info.version.to_string());
                PredefinedMenuItem::about(h, None, Some(metadata))?
            }
            Predefined::Services => PredefinedMenuItem::services(h, None)?,
            Predefined::Hide => PredefinedMenuItem::hide(h, None)?,
            Predefined::HideOthers => PredefinedMenuItem::hide_others(h, None)?,
            Predefined::ShowAll => PredefinedMenuItem::show_all(h, None)?,
            Predefined::Quit => PredefinedMenuItem::quit(h, None)?,
            Predefined::Undo => PredefinedMenuItem::undo(h, None)?,
            Predefined::Redo => PredefinedMenuItem::redo(h, None)?,
            Predefined::Cut => PredefinedMenuItem::cut(h, None)?,
            Predefined::Copy => PredefinedMenuItem::copy(h, None)?,
            Predefined::Paste => PredefinedMenuItem::paste(h, None)?,
            Predefined::SelectAll => PredefinedMenuItem::select_all(h, None)?,
            Predefined::Fullscreen => PredefinedMenuItem::fullscreen(h, None)?,
            Predefined::Minimize => PredefinedMenuItem::minimize(h, None)?,
            Predefined::Zoom => PredefinedMenuItem::maximize(h, None)?,
            Predefined::Separator => PredefinedMenuItem::separator(h)?,
        }),
    })
}

// The About panel: name, version and the icon attribution (muda shows `credits` on macOS).
pub fn about_metadata(name: &str, version: &str) -> AboutMetadata<'static> {
    AboutMetadata {
        name: Some(name.to_string()),
        version: Some(version.to_string()),
        credits: Some(ICON_ATTRIBUTION.to_string()),
        ..Default::default()
    }
}

pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::new(app)?;
    for sub in spec(crate::PRODUCT_NAME) {
        let items = sub
            .items
            .iter()
            .map(|i| build_item(app, *i))
            .collect::<tauri::Result<Vec<_>>>()?;
        let refs: Vec<&dyn IsMenuItem<R>> = items.iter().map(|b| b.as_ref()).collect();
        menu.append(&Submenu::with_items(app, sub.text, true, &refs)?)?;
    }
    Ok(menu)
}

pub fn emit_close_tab<R: Runtime>(app: &AppHandle<R>) {
    let _ = app.emit_to("main", CLOSE_TAB, ());
}

// Debug builds only: the dev mode `tabs:…:close` sends the event the "Close Tab" menu item sends.
#[tauri::command]
pub fn dev_close_tab<R: Runtime>(app: AppHandle<R>) {
    if crate::commands::DEV_OPTIONS {
        emit_close_tab(&app);
    }
}

// Debug builds only: the dev mode `menu:<event>` sends the event of a menu item from Rust.
#[tauri::command]
pub fn dev_menu_event<R: Runtime>(app: AppHandle<R>, event: String) {
    if crate::commands::DEV_OPTIONS
        && let Some(name) = PAGE_EVENTS.iter().find(|e| **e == event)
    {
        let _ = app.emit_to("main", name, ());
    }
}

pub fn on_event<R: Runtime>(app: &AppHandle<R>, event: MenuEvent) {
    let id = event.id().as_ref();
    if let Some(name) = PAGE_EVENTS.iter().find(|e| **e == id) {
        let _ = app.emit_to("main", name, ());
        return;
    }
    if id == CLOSE_WINDOW
        && let Some(window) = app.get_webview_window("main")
    {
        let _ = window.close();
    }
}

// Debug start log (dev options): the real menu tree as built, and the owners of ⌘W and ⇧⌘W in the
// spec. The tree walk cannot read accelerators (Tauri has no getter), so the spec gives them; the
// walk shows that no predefined "Close Window" is in the menu (M5b Task 1 check).
pub fn describe<R: Runtime>(menu: &Menu<R>) -> String {
    fn walk<R: Runtime>(items: Vec<MenuItemKind<R>>, out: &mut Vec<String>) {
        for item in items {
            match item {
                MenuItemKind::Submenu(s) => {
                    out.push(format!("[{}]", s.text().unwrap_or_default()));
                    walk(s.items().unwrap_or_default(), out);
                }
                MenuItemKind::MenuItem(i) => out.push(format!("item:{}", i.id().as_ref())),
                MenuItemKind::Predefined(p) => out.push(format!("predefined:{}", p.text().unwrap_or_default())),
                _ => out.push("other".into()),
            }
        }
    }
    let mut out = Vec::new();
    walk(menu.items().unwrap_or_default(), &mut out);
    let owners = |a: &str| {
        spec(crate::PRODUCT_NAME)
            .into_iter()
            .flat_map(|s| s.items)
            .filter(|i| i.accelerator() == Some(a))
            .count()
    };
    let keys = [
        "CmdOrCtrl+W",
        "CmdOrCtrl+Shift+W",
        "CmdOrCtrl+O",
        "CmdOrCtrl+R",
        "CmdOrCtrl+/",
    ];
    let owners: Vec<String> = keys.iter().map(|k| format!("{k} {}", owners(k))).collect();
    format!("menu: {}; owners: {}", out.join(" "), owners.join(", "))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn owners(accelerator: &str) -> Vec<Item> {
        spec(crate::PRODUCT_NAME)
            .into_iter()
            .flat_map(|s| s.items)
            .filter(|i| i.accelerator() == Some(accelerator))
            .collect()
    }

    #[test]
    fn one_owner_for_cmd_w_and_shift_cmd_w() {
        assert_eq!(
            owners("CmdOrCtrl+W"),
            vec![Item::Custom {
                id: CLOSE_TAB,
                text: "Close Tab",
                accelerator: "CmdOrCtrl+W"
            }]
        );
        assert_eq!(
            owners("CmdOrCtrl+Shift+W"),
            vec![Item::Custom {
                id: CLOSE_WINDOW,
                text: "Close Window",
                accelerator: "CmdOrCtrl+Shift+W"
            }]
        );
    }

    #[test]
    fn one_owner_for_the_m6_keys() {
        for (accelerator, id, text) in [
            ("CmdOrCtrl+O", OPEN_REPOSITORY, "Open Repository…"),
            ("CmdOrCtrl+R", REFRESH, "Refresh"),
            ("CmdOrCtrl+/", SHOW_SHORTCUTS, "Keyboard Shortcuts"),
        ] {
            assert_eq!(
                owners(accelerator),
                vec![Item::Custom { id, text, accelerator }],
                "{accelerator}"
            );
        }
        assert!(owners("CmdOrCtrl+Shift+R").is_empty());
    }

    #[test]
    fn file_starts_with_open_repository_and_view_with_refresh() {
        let first = |name: &str| {
            spec(crate::PRODUCT_NAME)
                .into_iter()
                .find(|s| s.text == name)
                .map(|s| s.items[0])
        };
        assert!(matches!(
            first("File"),
            Some(Item::Custom {
                id: OPEN_REPOSITORY,
                ..
            })
        ));
        assert!(matches!(first("View"), Some(Item::Custom { id: REFRESH, .. })));
        assert!(matches!(first("Help"), Some(Item::Custom { id: SHOW_SHORTCUTS, .. })));
    }

    #[test]
    fn every_custom_item_but_close_window_sends_a_page_event() {
        for item in spec(crate::PRODUCT_NAME).into_iter().flat_map(|s| s.items) {
            if let Item::Custom { id, .. } | Item::Plain { id, .. } = item {
                assert_eq!(PAGE_EVENTS.contains(&id), id != CLOSE_WINDOW, "{id}");
            }
        }
    }

    #[test]
    fn about_has_the_icon_attribution() {
        let m = about_metadata(crate::PRODUCT_NAME, "1.0.0");
        assert_eq!(m.credits.as_deref(), Some(ICON_ATTRIBUTION));
        assert!(ICON_ATTRIBUTION.contains("Jason Long") && ICON_ATTRIBUTION.contains("CC BY 3.0"));
        assert_eq!(m.version.as_deref(), Some("1.0.0"));
    }

    #[test]
    fn help_has_the_notices_item_without_a_key() {
        let help = spec(crate::PRODUCT_NAME)
            .into_iter()
            .find(|s| s.text == "Help")
            .unwrap()
            .items;
        assert!(help.contains(&Item::Plain {
            id: SHOW_NOTICES,
            text: "Third-Party Notices"
        }));
    }

    #[test]
    fn no_accelerator_has_two_owners() {
        let mut seen = std::collections::HashSet::new();
        for item in spec(crate::PRODUCT_NAME).into_iter().flat_map(|s| s.items) {
            if let Some(a) = item.accelerator() {
                assert!(seen.insert(a), "{a} has two owners");
            }
        }
    }

    #[test]
    fn edit_items_keep_copy_and_select_all() {
        let edit: Vec<Item> = spec(crate::PRODUCT_NAME)
            .into_iter()
            .find(|s| s.text == "Edit")
            .map(|s| s.items)
            .unwrap_or_default();
        for p in [
            Predefined::Copy,
            Predefined::SelectAll,
            Predefined::Paste,
            Predefined::Undo,
        ] {
            assert!(edit.contains(&Item::Predefined(p)), "{p:?}");
        }
    }
}
