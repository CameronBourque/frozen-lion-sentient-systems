// src/bridge.rs loads this as its tests module, to reach private functions.

use super::*;

#[test]
fn reads_the_port_and_token() {
    assert_eq!(
        parse_ready("READY 51234 0123abcd\n"),
        Some(Address {
            port: 51234,
            token: "0123abcd".to_string()
        })
    );
}

#[test]
fn skips_other_lines() {
    assert_eq!(
        parse_ready("12:00:00 info connected Connected to the game's tuner"),
        None
    );
    assert_eq!(parse_ready("READY"), None);
    assert_eq!(parse_ready("READY 51234"), None);
    assert_eq!(parse_ready("READY port 0123abcd"), None);
    assert_eq!(parse_ready("READY 70000 0123abcd"), None);
    assert_eq!(parse_ready("READY 51234 0123abcd extra"), None);
}

#[test]
fn passes_window_and_the_config() {
    let config = Path::new("C:/Users/Ana Lúcia/AppData/Roaming/app/sentient-systems.yaml");

    assert_eq!(
        bridge_args(Some(config)),
        [
            OsString::from("--window"),
            OsString::from("--config"),
            config.as_os_str().to_owned()
        ]
    );
}

#[test]
fn passes_only_window_with_no_config() {
    assert_eq!(bridge_args(None), [OsString::from("--window")]);
}

#[test]
fn finds_the_repo_config() {
    let config = repo_config();

    assert!(config.ends_with("tmp/sentient-systems.yaml"));
    assert!(
        config
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("package.json")
            .exists()
    );
}

#[test]
fn keeps_each_line_of_the_bridges_text() {
    let mut lines = StartLines::default();

    lines.push("7:43:49 PM  error: The config file has errors:\r\nbogus: Unknown field\n");

    assert_eq!(
        lines.message(Some(1)),
        "The bridge exited with code 1 before it was ready. Its last lines:\n\n7:43:49 PM  error: The config file has errors:\nbogus: Unknown field"
    );
}

#[test]
fn keeps_only_the_last_lines() {
    let mut lines = StartLines::default();

    for line in 0..=START_LINES {
        lines.push(&format!("line {line}"));
    }

    let message = lines.message(Some(1));

    assert!(!message.contains("line 0\n"));
    assert!(message.ends_with(&format!("line {START_LINES}")));
    assert_eq!(message.lines().count(), START_LINES + 2);
}

#[test]
fn says_when_the_bridge_wrote_nothing_or_had_no_code() {
    assert_eq!(
        StartLines::default().message(None),
        "The bridge stopped before it was ready, and wrote nothing."
    );
}
