use recall_core::{Error, Result};
use std::{fs, io::Write, path::Path, ptr};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    },
};
use zeroize::{Zeroize, Zeroizing};

pub struct DeviceVault;

impl recall_core::firebase::DeviceKeys for DeviceVault {
    fn load(&self, file: &Path) -> Result<Option<Zeroizing<String>>> {
        let encrypted = match fs::read(file) {
            Ok(bytes) if (1..=4096).contains(&bytes.len()) => bytes,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            _ => {
                return Err(Error::user(
                    "Não foi possível ler a chave protegida pelo Windows.",
                ));
            }
        };
        let mut bytes = transform(&encrypted, false)?;
        let result = std::str::from_utf8(&bytes)
            .map(|value| Zeroizing::new(value.to_owned()))
            .map_err(|_| Error::user("A chave protegida pelo Windows é inválida."));
        bytes.zeroize();
        result.map(Some)
    }

    fn create(&self, file: &Path, key: &str) -> Result<()> {
        let encrypted = transform(key.as_bytes(), true)?;
        let folder = file
            .parent()
            .ok_or_else(|| Error::user("Pasta do cofre inválida."))?;
        fs::create_dir_all(folder)?;
        let mut temp = tempfile::NamedTempFile::new_in(folder)?;
        temp.write_all(&encrypted)?;
        temp.as_file().sync_all()?;
        temp.persist_noclobber(file)
            .map_err(|_| Error::user("Não foi possível salvar a chave protegida."))?;
        Ok(())
    }
}

fn transform(input: &[u8], encrypt: bool) -> Result<Vec<u8>> {
    let source = CRYPT_INTEGER_BLOB {
        cbData: input.len() as u32,
        pbData: input.as_ptr().cast_mut(),
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };
    // DPAPI defaults to the current Windows user. Its output buffer must be freed with LocalFree.
    let result = unsafe {
        if encrypt {
            CryptProtectData(
                &source,
                ptr::null(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &source,
                ptr::null_mut(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        }
    };
    if result == 0 || output.pbData.is_null() {
        return Err(Error::user(
            "O Windows não conseguiu proteger ou recuperar a chave do cofre.",
        ));
    }
    let bytes = unsafe {
        let data = std::slice::from_raw_parts_mut(output.pbData, output.cbData as usize);
        let bytes = data.to_vec();
        if !encrypt {
            data.zeroize();
        }
        LocalFree(output.pbData.cast());
        bytes
    };
    Ok(bytes)
}
