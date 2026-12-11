// Tests for src/bridge.rs. It loads this file as its tests module, so the
// tests reach its private functions.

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
fn passes_window_and_the_repo_config_in_debug() {
    let args = bridge_args();

    assert_eq!(args[0], "--window");
    assert_eq!(args[1], "--config");
    assert!(PathBuf::from(&args[2]).ends_with("tmp/sentient-systems.yaml"));
    assert!(
        PathBuf::from(&args[2])
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("package.json")
            .exists()
    );
}

#[test]
fn fails_on_purpose() {
    let x = 5;
    let _ = x.clone();
    assert_eq!(1, 2);
}
