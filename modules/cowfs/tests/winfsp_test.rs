use cowfs::winfsp_fs::CowFsHost;
use std::fs;

#[test]
fn test_winfsp_mount_probe() {
    cowfs::winfsp_fs::mountmgr::ensure_ready()
        .expect("WinFsp Mount Manager 注册未启用，COW 卷无法被 canonicalize；先以管理员运行 cowfs service-setup");

    let temp = std::env::temp_dir().join(format!("winfsp_probe_{}", std::process::id()));
    let lower = temp.join("lower");
    let upper = temp.join("upper");
    let mount_dir = temp.join("mount");

    let _ = fs::create_dir_all(&lower);
    let _ = fs::create_dir_all(&upper);
    let _ = fs::remove_dir_all(&mount_dir);

    fs::write(lower.join("test.txt"), b"hello from lower").unwrap();

    let mut host = CowFsHost::mount(lower.clone(), upper.clone(), &mount_dir).unwrap();

    println!("FileSystemHost mounted and dispatcher started at {:?}", mount_dir);

    // Verify reading from mount point
    let read_back = fs::read_to_string(mount_dir.join("test.txt")).unwrap();
    println!("Read back from virtual mount: {:?}", read_back);
    assert_eq!(read_back, "hello from lower");

    // Verify writing to virtual mount (triggers Copy-Up)
    fs::write(mount_dir.join("test.txt"), b"modified in workspace").unwrap();
    let mod_read = fs::read_to_string(mount_dir.join("test.txt")).unwrap();
    println!("Modified in virtual mount: {:?}", mod_read);
    assert_eq!(mod_read, "modified in workspace");

    // Verify lower file is UNTOUCHED!
    let lower_read = fs::read_to_string(lower.join("test.txt")).unwrap();
    println!("Lower file content: {:?}", lower_read);
    assert_eq!(lower_read, "hello from lower");

    // Verify upper file has the modification!
    let upper_read = fs::read_to_string(upper.join("test.txt")).unwrap();
    println!("Upper file content: {:?}", upper_read);
    assert_eq!(upper_read, "modified in workspace");

    // Verify the mount point is registered with the Mount Manager: Win32
    // GetFinalPathNameByHandleW (behind std::fs::canonicalize) must resolve inside
    // the mount, otherwise DSH/Rust/Go/Java file tools fail with
    // ERROR_UNRECOGNIZED_VOLUME on the COW workspace.
    let canonical = fs::canonicalize(mount_dir.join("test.txt")).unwrap();
    let canonical_plain = cowfs::bindflt::strip_unc_prefix(&canonical);
    println!("Canonical path inside mount: {:?}", canonical_plain);
    assert!(
        canonical_plain.starts_with(&mount_dir),
        "canonical path must stay inside the mount point: {:?}",
        canonical_plain
    );
    assert_eq!(canonical_plain.file_name().unwrap(), "test.txt");

    let canonical_dir = fs::canonicalize(&mount_dir).unwrap();
    let canonical_dir_plain = cowfs::bindflt::strip_unc_prefix(&canonical_dir);
    println!("Canonical mount point: {:?}", canonical_dir_plain);
    assert!(canonical_dir_plain.starts_with(&mount_dir));

    host.unmount();
    host.stop();

    let _ = fs::remove_dir_all(&temp);
}
