"""Exercise the unsigned package boundary without installing or signing anything."""

import base64
import hashlib
import tempfile
import unittest
import zipfile
from pathlib import Path

import windows_msix as msix


class WindowsMsixTest(unittest.TestCase):
    def test_unsigned_package(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            source = root / "AppxManifest.xml"
            data = msix.manifest("1.1.0.0").encode()
            source.write_bytes(data)
            files = {source.name: source}
            sha = base64.b64encode(hashlib.sha256(data).digest()).decode()
            blocks = (
                '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
                'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">'
                f'<File Name="{source.name}" Size="{len(data)}">'
                f'<Block Hash="{sha}"/></File></BlockMap>'
            )
            original = {
                source.name: data,
                "AppxBlockMap.xml": blocks,
                "[Content_Types].xml": "",
            }
            package = root / "test.msix"

            def pack(entries):
                with zipfile.ZipFile(package, "w") as archive:
                    for name, payload in entries.items():
                        archive.writestr(name, payload)

            for change, error in (
                ({"extra.exe": b""}, "file-set"),
                (
                    {source.name: data.replace(b"runFullTrust", b"runFullTrusx")},
                    "content",
                ),
                ({"AppxBlockMap.xml": blocks.replace(sha, "invalid")}, "block-hash"),
            ):
                with self.subTest(error=error):
                    pack(original | change)
                    with self.assertRaisesRegex(ValueError, error):
                        msix.verify_archive(package, files)
            pack(original | {"AppxSignature.p7x": b"fixture"})
            with self.assertRaisesRegex(ValueError, "signed-input"):
                msix.normalize_unsigned_timestamps(package)
            pack(original)
            msix.normalize_unsigned_timestamps(package)
            msix.verify_archive(package, files)
            first = msix.digest(package)
            msix.normalize_unsigned_timestamps(package)
            self.assertEqual(msix.digest(package), first)


if __name__ == "__main__":
    unittest.main()
