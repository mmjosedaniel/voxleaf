"""Verify ADR-0080 archive inputs as data, without importing a historical runtime."""

import hashlib
from pathlib import Path
from typing import Final

_C05_SCHEMA: Final = "generated/protocol_schemas.py"
_C05_IDENTITY: Final = (
    38_079,
    "bd6cf2e3b0c49b3ca2ba9877bf2ccd6ea83bac1630b086c0b8f65f538d7e64b5",
)
_BASE_IDENTITIES: Final = {
    "__init__.py": (240, "e73f48db20d063411d2b6e7a0b599a24b01159f3b233f5506c835cc09a8e49b5"),
    "chatterbox_adapter.py": (
        14193,
        "f7fd0e9f745954dbe5881a5428972793f619335a643a7d3b768368a6fdca707e",
    ),
    "chatterbox_service.py": (
        756,
        "feedf00f006699fea7fae2bed1d5192709be2e8b124ac48339bc99b44b284727",
    ),
    "engine.py": (2100, "29784f682d3d1201069b99abe757d286edf71ed3bcb55be4908aef7f4b63350b"),
    "fake_engine.py": (6915, "7a79f01a35a74ccdc0a08217e612f7e12c98cfabad58dde5e94ea84486791760"),
    "protocol.py": (12582, "792175578ceaf334f7cf9da25666ec8c6ec64a00e15d8756fc87cbf5b0b2b4f9"),
    "service.py": (15229, "5f64cfe8ff6960ec11a704ab44d5ad5a46d51ae32d57a6dff8c08e54d2389d12"),
}
HISTORICAL_IDENTITIES: Final = {
    "2": _BASE_IDENTITIES,
    "3": _BASE_IDENTITIES
    | {
        "generated/__init__.py": (
            62,
            "17a64d50b529456f687df12500bd11c344b421ca33d87e3aedc21c1cdad14033",
        ),
        "generated/protocol_schemas.py": (
            37039,
            "6a00feebccaf7584f8304bd796661790c90efaa30b641b96d20fcd858a5f8650",
        ),
    },
}


def test_frozen_source_identities() -> None:
    root = Path(__file__).resolve().parents[1] / "release/frozen/chatterbox"
    for group, identities in (
        ("v3", HISTORICAL_IDENTITIES["3"]),
        ("c05", {_C05_SCHEMA: _C05_IDENTITY}),
    ):
        for module, (size, digest) in identities.items():
            path = root / group / f"{module}.src"
            assert path.resolve().is_relative_to(root.resolve())
            assert path.stat().st_size == size
            assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
