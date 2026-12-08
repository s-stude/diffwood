// Window size and position between starts (docs/plans/completed/m6-desktop.md, Task 8): key `window` in
// settings.json, set through the store plugin's Rust API on the preflight's store path. Only the
// cache is set; the page's debounced saves and the plugin's exit save write it.

use std::sync::{Arc, Mutex};

use serde_json::{Value, json};
use tauri::{Manager, Monitor, Runtime, WebviewWindow, WindowEvent};
use tauri_plugin_store::{Store, StoreBuilder};

pub const KEY: &str = "window";
// A restored window must show at least this much on one monitor, else it is centered.
pub const VISIBLE_MIN: f64 = 100.0;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Place {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

pub fn parse(v: &Value) -> Option<Place> {
    let n = |k: &str| v.get(k)?.as_f64().filter(|f| f.is_finite());
    let place = Place {
        x: n("x")?,
        y: n("y")?,
        width: n("width")?,
        height: n("height")?,
    };
    (place.width > 0.0 && place.height > 0.0).then_some(place)
}

pub fn to_value(p: Place) -> Value {
    json!({ "x": p.x.round(), "y": p.y.round(), "width": p.width.round(), "height": p.height.round() })
}

// The size to set (at least the window minimum) and the position, when the window then shows at
// least VISIBLE_MIN × VISIBLE_MIN points on one monitor.
pub fn restore_plan(saved: Place, min: (f64, f64), monitors: &[Rect]) -> (f64, f64, Option<(f64, f64)>) {
    let width = saved.width.max(min.0);
    let height = saved.height.max(min.1);
    let visible = monitors.iter().any(|m| {
        let w = (saved.x + width).min(m.x + m.width) - saved.x.max(m.x);
        let h = (saved.y + height).min(m.y + m.height) - saved.y.max(m.y);
        w >= VISIBLE_MIN && h >= VISIBLE_MIN
    });
    (width, height, visible.then_some((saved.x, saved.y)))
}

pub struct WindowStore<R: Runtime>(Mutex<Option<Arc<Store<R>>>>);

impl<R: Runtime> Default for WindowStore<R> {
    fn default() -> Self {
        WindowStore(Mutex::new(None))
    }
}

fn monitor_rect(m: &Monitor) -> Rect {
    let s = m.scale_factor();
    Rect {
        x: m.position().x as f64 / s,
        y: m.position().y as f64 / s,
        width: m.size().width as f64 / s,
        height: m.size().height as f64 / s,
    }
}

// Called in `setup` when the preflight allowed the store: opens the store with auto-save off and
// restores the saved place. Returns a line for the dev log.
pub fn restore<R: Runtime>(window: &WebviewWindow<R>, store_path: &std::path::Path) -> tauri::Result<String> {
    let app = window.app_handle();
    let store = StoreBuilder::new(app, store_path)
        .disable_auto_save()
        .build()
        .map_err(|e| tauri::Error::Io(std::io::Error::other(e.to_string())))?;
    *app.state::<WindowStore<R>>()
        .0
        .lock()
        .unwrap_or_else(|p| p.into_inner()) = Some(store.clone());
    let Some(saved) = store.get(KEY).as_ref().and_then(parse) else {
        return Ok("window: nothing saved".into());
    };
    let monitors: Vec<Rect> = window.available_monitors()?.iter().map(monitor_rect).collect();
    let (width, height, at) = restore_plan(saved, (crate::WINDOW_MIN.0, crate::WINDOW_MIN.1), &monitors);
    window.set_size(tauri::LogicalSize::new(width, height))?;
    match at {
        Some((x, y)) => window.set_position(tauri::LogicalPosition::new(x, y))?,
        None => window.center()?,
    }
    Ok(format!(
        "window: restored {width}x{height} at {}",
        at.map(|(x, y)| format!("{x},{y}"))
            .unwrap_or_else(|| "center (saved place not visible)".into())
    ))
}

// Resized / Moved: the current place goes into the store cache (not while full screen or minimized).
pub fn on_event<R: Runtime>(window: &tauri::Window<R>, event: &WindowEvent) {
    if !matches!(event, WindowEvent::Resized(_) | WindowEvent::Moved(_)) {
        return;
    }
    let state = window.state::<WindowStore<R>>();
    let Some(store) = state.0.lock().unwrap_or_else(|p| p.into_inner()).clone() else {
        return;
    };
    if window.is_fullscreen().unwrap_or(true) || window.is_minimized().unwrap_or(true) {
        return;
    }
    let (Ok(scale), Ok(pos), Ok(size)) = (window.scale_factor(), window.outer_position(), window.inner_size()) else {
        return;
    };
    store.set(
        KEY,
        to_value(Place {
            x: pos.x as f64 / scale,
            y: pos.y as f64 / scale,
            width: size.width as f64 / scale,
            height: size.height as f64 / scale,
        }),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAIN: Rect = Rect {
        x: 0.0,
        y: 0.0,
        width: 1512.0,
        height: 982.0,
    };
    const RIGHT: Rect = Rect {
        x: 1512.0,
        y: 0.0,
        width: 1920.0,
        height: 1080.0,
    };

    fn place(x: f64, y: f64, width: f64, height: f64) -> Place {
        Place { x, y, width, height }
    }

    #[test]
    fn parses_a_place_and_rejects_wrong_values() {
        assert_eq!(
            parse(&json!({"x": 10, "y": 20.5, "width": 1000, "height": 700})),
            Some(place(10.0, 20.5, 1000.0, 700.0))
        );
        for bad in [
            json!(null),
            json!("1000x700"),
            json!({"x": 10, "y": 20, "width": 1000}),
            json!({"x": "10", "y": 20, "width": 1000, "height": 700}),
            json!({"x": 10, "y": 20, "width": 0, "height": 700}),
            json!({"x": 10, "y": 20, "width": -5, "height": 700}),
        ] {
            assert_eq!(parse(&bad), None, "{bad}");
        }
    }

    #[test]
    fn rounds_the_saved_values() {
        assert_eq!(
            to_value(place(10.4, 20.6, 999.5, 700.2)),
            json!({"x": 10.0, "y": 21.0, "width": 1000.0, "height": 700.0})
        );
    }

    #[test]
    fn restores_a_visible_place() {
        assert_eq!(
            restore_plan(place(200.0, 100.0, 1000.0, 700.0), (900.0, 560.0), &[MAIN]),
            (1000.0, 700.0, Some((200.0, 100.0)))
        );
    }

    #[test]
    fn keeps_the_minimum_size() {
        assert_eq!(
            restore_plan(place(0.0, 0.0, 400.0, 300.0), (900.0, 560.0), &[MAIN]),
            (900.0, 560.0, Some((0.0, 0.0)))
        );
    }

    #[test]
    fn centers_a_window_that_is_not_visible_enough() {
        let gone = place(5000.0, 3000.0, 1000.0, 700.0);
        assert_eq!(restore_plan(gone, (900.0, 560.0), &[MAIN]).2, None);
        let edge = place(1512.0 - 50.0, 100.0, 1000.0, 700.0);
        assert_eq!(restore_plan(edge, (900.0, 560.0), &[MAIN]).2, None);
        let enough = place(1512.0 - 100.0, 100.0, 1000.0, 700.0);
        assert_eq!(restore_plan(enough, (900.0, 560.0), &[MAIN]).2, Some((1412.0, 100.0)));
        assert_eq!(restore_plan(gone, (900.0, 560.0), &[]).2, None);
    }

    #[test]
    fn a_place_on_a_second_monitor_stays_while_that_monitor_is_there() {
        let right = place(2000.0, 200.0, 1000.0, 700.0);
        assert_eq!(
            restore_plan(right, (900.0, 560.0), &[MAIN, RIGHT]).2,
            Some((2000.0, 200.0))
        );
        assert_eq!(restore_plan(right, (900.0, 560.0), &[MAIN]).2, None);
    }
}
