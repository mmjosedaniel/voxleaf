use super::*;

#[test]
fn rejects_unissued_references_and_non_local_targets() {
    for invalid in ["v1:", "v1:111", "v1:gg", "v1:00", "v2:00", r"C:\book.epub"] {
        assert_eq!(unseal(invalid).unwrap_err(), UNAVAILABLE);
    }
    for invalid in [
        r"\\host\share\book.epub",
        r"\\?\C:\book.epub",
        r"\\.\NUL.epub",
        r"C:\CON.epub",
        r"C:\aux.txt\test.epub",
        r"C:\book.txt:file.epub",
        r"C:\test\..\book.epub",
        r"C:book.epub",
        r"C:\book.txt",
    ] {
        assert!(open_local(invalid).is_err());
    }
}

#[test]
fn rechecks_the_selected_file_and_bounds_reads_across_cancellation() {
    // TEMP can use an 8.3 alias. Build the fixture with the long DOS path
    // the picker supplies so the handle comparison is meaningful on CI too.
    let temp = fs::canonicalize(std::env::temp_dir()).unwrap();
    let temp = temp.to_str().unwrap();
    let dir = Path::new(temp.strip_prefix(r"\\?\").unwrap_or(temp))
        .join(format!("voxleaf-library-{}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("Síntesis.EPUB");
    let moved = dir.join("moved.epub");
    fs::write(&path, b"first").unwrap();
    let opened = open_local(path.to_str().unwrap()).unwrap();
    assert_eq!(verify_opened_location(&opened, &moved), Err(UNAVAILABLE));
    drop(opened);
    let token = seal(path.to_str().unwrap()).unwrap();
    assert!(token.starts_with("v1:") && !token.contains("ntesis"));
    cancel_library_epub_read(6);
    assert!(matches!(ReadSlot::acquire(6), Err("cancelled")));
    let slot = ReadSlot::acquire(7).unwrap();
    assert!(ReadSlot::acquire(8).is_err());
    cancel_library_epub_read(8);
    assert_eq!(slot.read(&token).unwrap(), b"first");
    fs::rename(&path, &moved).unwrap();
    assert_eq!(slot.read(&token).unwrap_err(), UNAVAILABLE);
    fs::hard_link(&moved, &path).unwrap();
    assert_eq!(slot.read(&token).unwrap_err(), UNAVAILABLE);
    fs::remove_file(&path).unwrap();
    File::create(&path).unwrap().set_len(MAX_SIZE + 1).unwrap();
    assert_eq!(slot.read(&token).unwrap_err(), "too-large");
    cancel_library_epub_read(7);
    assert_eq!(slot.read(&token).unwrap_err(), "cancelled");
    assert!(ReadSlot::acquire(8).is_err());
    drop(slot);
    cancel_library_epub_read(7);
    fs::write(&path, b"replacement").unwrap();
    assert_eq!(
        ReadSlot::acquire(8).unwrap().read(&token).unwrap(),
        b"replacement"
    );
    fs::remove_file(&path).unwrap();
    fs::remove_file(&moved).unwrap();
    fs::remove_dir(&dir).unwrap();
}
