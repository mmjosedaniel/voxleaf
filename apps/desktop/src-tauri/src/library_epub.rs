//! One local EPUB chosen by the user. Only an opaque DPAPI token crosses
//! the path boundary. No command accepts a path or returns a system error.
use std::{
    fs::{self, File, OpenOptions},
    io::Read,
    os::windows::{fs::OpenOptionsExt, io::AsRawHandle},
    path::Path,
    ptr::{null, null_mut},
    sync::Mutex,
};

use tauri::{WebviewWindow, ipc::Response};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    },
    Storage::FileSystem::{
        BY_HANDLE_FILE_INFORMATION, FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAG_OPEN_REPARSE_POINT,
        FILE_SHARE_READ, GetDriveTypeW, GetFileInformationByHandle, GetFinalPathNameByHandleW,
    },
    System::WindowsProgramming::{DRIVE_FIXED, DRIVE_REMOVABLE},
    UI::Controls::Dialogs::{
        CommDlgExtendedError, GetOpenFileNameW, OFN_DONTADDTORECENT, OFN_EXPLORER,
        OFN_FILEMUSTEXIST, OFN_HIDEREADONLY, OFN_NOCHANGEDIR, OFN_NODEREFERENCELINKS,
        OFN_PATHMUSTEXIST, OPENFILENAMEW,
    },
};

const UNAVAILABLE: &str = "unavailable";
const MAX_TOKEN: usize = 16384;
const MAX_SIZE: u64 = 100 * 1024 * 1024;
type Result<T> = std::result::Result<T, &'static str>;

fn dpapi(data: &[u8], protect: bool) -> Result<Vec<u8>> {
    fn blob(bytes: &[u8]) -> CRYPT_INTEGER_BLOB {
        CRYPT_INTEGER_BLOB {
            cbData: bytes.len() as u32,
            pbData: bytes.as_ptr().cast_mut(),
        }
    }
    let input = blob(data);
    let purpose = blob(b"com.voxleaf.desktop/library/epub/v1");
    let mut output = CRYPT_INTEGER_BLOB::default();
    // SAFETY: Both read-only input slices live through the synchronous call.
    // Successful DPAPI output belongs to the caller and is freed with LocalFree.
    unsafe {
        let ok = if protect {
            CryptProtectData(
                &input,
                null(),
                &purpose,
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                null_mut(),
                &purpose,
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if ok == 0 || output.pbData.is_null() {
            return Err(UNAVAILABLE);
        }
        let bytes = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData.cast());
        Ok(bytes)
    }
}

fn seal(path: &str) -> Result<String> {
    use std::fmt::Write;
    let bytes = dpapi(path.as_bytes(), true)?;
    if 3 + bytes.len() * 2 > MAX_TOKEN {
        return Err(UNAVAILABLE);
    }
    let mut token = String::from("v1:");
    for byte in bytes {
        write!(token, "{byte:02x}").map_err(|_| UNAVAILABLE)?;
    }
    Ok(token)
}

fn unseal(token: &str) -> Result<String> {
    if token.len() > MAX_TOKEN {
        return Err(UNAVAILABLE);
    }
    let hex = token.strip_prefix("v1:").ok_or(UNAVAILABLE)?;
    if hex.is_empty()
        || !hex.len().is_multiple_of(2)
        || !hex.bytes().all(|b| matches!(b, b'0'..=b'9'|b'a'..=b'f'))
    {
        return Err(UNAVAILABLE);
    }
    let bytes = (0..hex.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&hex[i..i + 2], 16).map_err(|_| UNAVAILABLE))
        .collect::<Result<Vec<_>>>()?;
    String::from_utf8(dpapi(&bytes, false)?).map_err(|_| UNAVAILABLE)
}

fn invalid_component(part: &str) -> bool {
    let stem = part
        .split('.')
        .next()
        .unwrap_or_default()
        .trim_end()
        .to_ascii_uppercase();
    part.is_empty()
        || part.ends_with([' ', '.'])
        || matches!(
            stem.as_str(),
            "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
        )
        || stem
            .strip_prefix("COM")
            .or_else(|| stem.strip_prefix("LPT"))
            .is_some_and(|suffix| {
                matches!(
                    suffix,
                    "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³"
                )
            })
}

fn open_local(path: &str) -> Result<File> {
    // Require a local drive root, never a UNC/device path or alternate stream.
    let [drive, b':', b'\\', ..] = path.as_bytes() else {
        return Err(UNAVAILABLE);
    };
    if !drive.is_ascii_alphabetic()
        || path[3..].contains([':', '/', '\0'])
        || path[3..].split('\\').any(invalid_component)
        || !Path::new(path)
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("epub"))
    {
        return Err(UNAVAILABLE);
    }
    let root = [*drive as u16, b':' as u16, b'\\' as u16, 0];
    // SAFETY: root is a NUL-terminated UTF-16 drive root.
    if !matches!(
        unsafe { GetDriveTypeW(root.as_ptr()) },
        DRIVE_FIXED | DRIVE_REMOVABLE
    ) {
        return Err(UNAVAILABLE);
    }
    use std::os::windows::fs::MetadataExt;
    let path = Path::new(path);
    for part in path.ancestors().collect::<Vec<_>>().into_iter().rev() {
        let meta = fs::symlink_metadata(part).map_err(|_| UNAVAILABLE)?;
        if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
            || (part == path && !meta.is_file())
        {
            return Err(UNAVAILABLE);
        }
    }
    let file = OpenOptions::new()
        .read(true)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
        .share_mode(FILE_SHARE_READ)
        .open(path)
        .map_err(|_| UNAVAILABLE)?;
    let mut info = BY_HANDLE_FILE_INFORMATION::default();
    // SAFETY: file owns a live handle and info is writable during this call.
    if unsafe { GetFileInformationByHandle(file.as_raw_handle(), &mut info) } == 0
        || info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT != 0
        || info.nNumberOfLinks != 1
    {
        return Err(UNAVAILABLE);
    }
    verify_opened_location(&file, path)?;
    Ok(file)
}

// An ancestor may have changed after the metadata checks. Verify the
// normalized DOS path on the handle we will actually read, before any bytes.
fn verify_opened_location(file: &File, expected: &Path) -> Result<()> {
    let mut path = vec![0u16; 32768];
    // SAFETY: the live handle and the entire writable UTF-16 buffer are valid.
    let count = unsafe {
        GetFinalPathNameByHandleW(
            file.as_raw_handle(),
            path.as_mut_ptr(),
            path.len() as u32,
            0,
        )
    } as usize;
    if count == 0 || count >= path.len() {
        return Err(UNAVAILABLE);
    }
    let actual = String::from_utf16(&path[..count]).map_err(|_| UNAVAILABLE)?;
    let local = actual.strip_prefix(r"\\?\").ok_or(UNAVAILABLE)?;
    if !local.eq_ignore_ascii_case(expected.to_str().ok_or(UNAVAILABLE)?) {
        return Err(UNAVAILABLE);
    }
    Ok(())
}

fn choose(owner: isize) -> Result<Option<String>> {
    static PICKER: Mutex<()> = Mutex::new(());
    let _guard = PICKER.try_lock().map_err(|_| UNAVAILABLE)?;
    let mut path = vec![0u16; 32768];
    let mut dialog = OPENFILENAMEW {
        lStructSize: size_of::<OPENFILENAMEW>() as u32,
        hwndOwner: owner as _,
        lpstrFilter: windows_sys::w!("EPUB (*.epub)\0*.epub\0"),
        nFilterIndex: 1,
        lpstrFile: path.as_mut_ptr(),
        nMaxFile: path.len() as u32,
        Flags: OFN_EXPLORER
            | OFN_FILEMUSTEXIST
            | OFN_PATHMUSTEXIST
            | OFN_HIDEREADONLY
            | OFN_NOCHANGEDIR
            | OFN_NODEREFERENCELINKS
            | OFN_DONTADDTORECENT,
        ..Default::default()
    };
    // SAFETY: The owner's window handle comes from Tauri. The filter is
    // double NUL-terminated and path stays allocated throughout the dialog.
    if unsafe { GetOpenFileNameW(&mut dialog) } == 0 {
        // SAFETY: Read the extended error on the dialog's calling thread.
        return if unsafe { CommDlgExtendedError() } == 0 {
            Ok(None)
        } else {
            Err(UNAVAILABLE)
        };
    }
    let end = path.iter().position(|&c| c == 0).ok_or(UNAVAILABLE)?;
    let path = String::from_utf16(&path[..end]).map_err(|_| UNAVAILABLE)?;
    open_local(&path)?;
    seal(&path).map(Some)
}

#[tauri::command]
pub async fn choose_library_epub(window: WebviewWindow) -> Result<Option<String>> {
    let owner = window.hwnd().map_err(|_| UNAVAILABLE)?.0 as isize;
    tauri::async_runtime::spawn_blocking(move || choose(owner))
        .await
        .map_err(|_| UNAVAILABLE)?
}

// The cancel command can run before the async read command is first polled.
// Keep at most one early cancellation and hold the slot until its worker
// drains. Never hold the lock across a file operation.
enum ReadState {
    Idle,
    CancelledBeforeStart(u32),
    Reading(u32),
    Cancelling,
}
static READ_STATE: Mutex<ReadState> = Mutex::new(ReadState::Idle);

struct ReadSlot;

impl ReadSlot {
    fn acquire(request_id: u32) -> Result<Self> {
        let mut state = READ_STATE.lock().map_err(|_| UNAVAILABLE)?;
        match *state {
            ReadState::CancelledBeforeStart(id) if id == request_id => {
                *state = ReadState::Idle;
                return Err("cancelled");
            }
            ReadState::Reading(_) | ReadState::Cancelling => return Err(UNAVAILABLE),
            _ => {}
        }
        *state = ReadState::Reading(request_id);
        Ok(Self)
    }

    fn check(&self) -> Result<()> {
        if matches!(
            *READ_STATE.lock().map_err(|_| UNAVAILABLE)?,
            ReadState::Reading(_)
        ) {
            Ok(())
        } else {
            Err("cancelled")
        }
    }

    fn read(&self, token: &str) -> Result<Vec<u8>> {
        self.check()?;
        let mut file = open_local(&unseal(token)?)?;
        let size = file.metadata().map_err(|_| UNAVAILABLE)?.len();
        if size > MAX_SIZE {
            return Err("too-large");
        }
        self.check()?;
        let mut bytes = vec![0; size as usize];
        for chunk in bytes.chunks_mut(256 * 1024) {
            self.check()?;
            file.read_exact(chunk).map_err(|_| UNAVAILABLE)?;
        }
        if file.read(&mut [0]).map_err(|_| UNAVAILABLE)? != 0 {
            return Err(UNAVAILABLE);
        }
        self.check()?;
        Ok(bytes)
    }
}

impl Drop for ReadSlot {
    fn drop(&mut self) {
        if let Ok(mut state) = READ_STATE.lock() {
            *state = ReadState::Idle;
        }
    }
}

#[tauri::command]
pub async fn read_library_epub(token: String, request_id: u32) -> Result<Response> {
    let slot = ReadSlot::acquire(request_id)?;
    let bytes = tauri::async_runtime::spawn_blocking(move || slot.read(&token))
        .await
        .map_err(|_| UNAVAILABLE)??;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub fn cancel_library_epub_read(request_id: u32) {
    if let Ok(mut state) = READ_STATE.lock() {
        match *state {
            ReadState::Reading(id) if id == request_id => *state = ReadState::Cancelling,
            ReadState::Idle | ReadState::CancelledBeforeStart(_) => {
                *state = ReadState::CancelledBeforeStart(request_id);
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests;
